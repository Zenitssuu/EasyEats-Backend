#!/usr/bin/env bash
# Build, push, migrate, and roll an EasyEats service on ECS Fargate.
# Required env: AWS_REGION, ECR_REGISTRY, CLUSTER, IMAGE_TAG
# Usage: scripts/deploy-service.sh <service-name>
#   service-name: user-service | restaurant-service | order-service | payment-service | notification-service
set -euo pipefail

SERVICE="${1:?usage: deploy-service.sh <service-name>}"

: "${AWS_REGION:?AWS_REGION is required}"
: "${ECR_REGISTRY:?ECR_REGISTRY is required}"
: "${CLUSTER:?CLUSTER is required}"
: "${IMAGE_TAG:?IMAGE_TAG is required}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
IMAGE="${ECR_REGISTRY}/${SERVICE}:${IMAGE_TAG}"

# Map repo service folder -> ECS service names + migrate task family.
declare -A ECS_SERVICES=(
  [user-service]="user-api user-relay"
  [restaurant-service]="restaurant-api restaurant-grpc"
  [order-service]="order-api order-relay order-consumer order-expiry"
  [payment-service]="payment-api payment-relay payment-consumer"
  [notification-service]="notification-api notification-consumer"
)

declare -A MIGRATE_FAMILY=(
  [user-service]="user-migrate"
  [restaurant-service]="restaurant-migrate"
  [order-service]="order-migrate"
  [payment-service]="payment-migrate"
  [notification-service]="notification-migrate"
)

if [[ -z "${ECS_SERVICES[$SERVICE]+x}" ]]; then
  echo "unknown service: ${SERVICE}" >&2
  exit 1
fi

echo "==> Building ${IMAGE}"
docker build -f "${ROOT}/services/${SERVICE}/Dockerfile" -t "${IMAGE}" "${ROOT}"

echo "==> Pushing ${IMAGE}"
docker push "${IMAGE}"

# Register a new task definition revision for each ECS service with the new image, then deploy.
register_and_deploy() {
  local ecs_service="$1"
  local td_arn family container_name new_td_arn

  td_arn="$(aws ecs describe-services \
    --cluster "${CLUSTER}" \
    --services "${ecs_service}" \
    --region "${AWS_REGION}" \
    --query 'services[0].taskDefinition' \
    --output text)"

  family="$(aws ecs describe-task-definition \
    --task-definition "${td_arn}" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition.family' \
    --output text)"

  container_name="${ecs_service}"

  aws ecs describe-task-definition \
    --task-definition "${td_arn}" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition' \
    --output json \
  | jq --arg IMAGE "${IMAGE}" --arg NAME "${container_name}" '
      .containerDefinitions |= map(if .name == $NAME then .image = $IMAGE else . end)
      | del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)
    ' >"/tmp/${ecs_service}-td.json"

  new_td_arn="$(aws ecs register-task-definition \
    --cli-input-json "file:///tmp/${ecs_service}-td.json" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition.taskDefinitionArn' \
    --output text)"

  echo "==> Updating ${ecs_service} -> ${new_td_arn}"
  aws ecs update-service \
    --cluster "${CLUSTER}" \
    --service "${ecs_service}" \
    --task-definition "${new_td_arn}" \
    --force-new-deployment \
    --region "${AWS_REGION}" \
    >/dev/null
}

run_migrate() {
  local family="${MIGRATE_FAMILY[$SERVICE]}"
  local td_arn task_arn exit_code first_svc net_json

  first_svc="$(echo "${ECS_SERVICES[$SERVICE]}" | awk '{print $1}')"
  net_json="$(aws ecs describe-services \
    --cluster "${CLUSTER}" \
    --services "${first_svc}" \
    --region "${AWS_REGION}" \
    --query 'services[0].networkConfiguration.awsvpcConfiguration' \
    --output json)"

  td_arn="$(aws ecs describe-task-definition \
    --task-definition "${family}" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition.taskDefinitionArn' \
    --output text)"

  aws ecs describe-task-definition \
    --task-definition "${td_arn}" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition' \
    --output json \
  | jq --arg IMAGE "${IMAGE}" --arg NAME "${family}" '
      .containerDefinitions |= map(if .name == $NAME then .image = $IMAGE else . end)
      | del(.taskDefinitionArn, .revision, .status, .requiresAttributes, .compatibilities, .registeredAt, .registeredBy)
    ' >"/tmp/${family}-td.json"

  td_arn="$(aws ecs register-task-definition \
    --cli-input-json "file:///tmp/${family}-td.json" \
    --region "${AWS_REGION}" \
    --query 'taskDefinition.taskDefinitionArn' \
    --output text)"

  jq -n \
    --argjson net "${net_json}" \
    --arg cluster "${CLUSTER}" \
    --arg td "${td_arn}" \
    '{
      cluster: $cluster,
      taskDefinition: $td,
      launchType: "FARGATE",
      networkConfiguration: {
        awsvpcConfiguration: {
          subnets: $net.subnets,
          securityGroups: $net.securityGroups,
          assignPublicIp: "DISABLED"
        }
      }
    }' >"/tmp/${family}-run-task.json"

  echo "==> Running migration task ${td_arn}"
  task_arn="$(aws ecs run-task \
    --cli-input-json "file:///tmp/${family}-run-task.json" \
    --region "${AWS_REGION}" \
    --query 'tasks[0].taskArn' \
    --output text)"

  echo "==> Waiting for migration task ${task_arn}"
  aws ecs wait tasks-stopped \
    --cluster "${CLUSTER}" \
    --tasks "${task_arn}" \
    --region "${AWS_REGION}"

  exit_code="$(aws ecs describe-tasks \
    --cluster "${CLUSTER}" \
    --tasks "${task_arn}" \
    --region "${AWS_REGION}" \
    --query 'tasks[0].containers[0].exitCode' \
    --output text)"

  if [[ "${exit_code}" != "0" ]]; then
    echo "migration failed with exit code ${exit_code}" >&2
    aws ecs describe-tasks \
      --cluster "${CLUSTER}" \
      --tasks "${task_arn}" \
      --region "${AWS_REGION}" \
      --output json >&2
    exit 1
  fi
  echo "==> Migration OK"
}

run_migrate

for svc in ${ECS_SERVICES[$SERVICE]}; do
  register_and_deploy "${svc}"
done

echo "==> Waiting for services to stabilize"
aws ecs wait services-stable \
  --cluster "${CLUSTER}" \
  --services ${ECS_SERVICES[$SERVICE]} \
  --region "${AWS_REGION}"

echo "==> Deployed ${SERVICE} @ ${IMAGE_TAG}"
