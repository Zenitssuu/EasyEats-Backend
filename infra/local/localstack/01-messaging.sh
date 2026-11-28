#!/usr/bin/env bash
# Creates the SNS topics, SQS queues (with DLQs after 3 receives) and subscriptions that mirror production.
# Runs automatically when LocalStack reports ready (mounted at /etc/localstack/init/ready.d).
set -euo pipefail

REGION="${AWS_DEFAULT_REGION:-ap-south-1}"
ACCOUNT="000000000000"

for topic in user-events order-events payment-events; do
  awslocal sns create-topic --name "$topic" >/dev/null
done

# create_queue <name> : creates <name> and <name>-dlq with a RedrivePolicy, prints the queue ARN.
create_queue() {
  local name="$1"
  local dlq_url dlq_arn queue_url
  dlq_url=$(awslocal sqs create-queue --queue-name "${name}-dlq" --query QueueUrl --output text)
  dlq_arn=$(awslocal sqs get-queue-attributes --queue-url "$dlq_url" --attribute-names QueueArn \
    --query Attributes.QueueArn --output text)
  queue_url=$(awslocal sqs create-queue --queue-name "$name" \
    --attributes "{\"RedrivePolicy\": \"{\\\"deadLetterTargetArn\\\":\\\"${dlq_arn}\\\",\\\"maxReceiveCount\\\":\\\"3\\\"}\"}" \
    --query QueueUrl --output text)
  awslocal sqs get-queue-attributes --queue-url "$queue_url" --attribute-names QueueArn \
    --query Attributes.QueueArn --output text
}

subscribe() {
  local topic="$1" queue_arn="$2"
  awslocal sns subscribe --topic-arn "arn:aws:sns:${REGION}:${ACCOUNT}:${topic}" \
    --protocol sqs --notification-endpoint "$queue_arn" >/dev/null
}

payment_order_arn=$(create_queue payment-order-events)
order_payment_arn=$(create_queue order-payment-events)
notification_arn=$(create_queue notification-events)

subscribe order-events "$payment_order_arn"
subscribe payment-events "$order_payment_arn"
subscribe user-events "$notification_arn"
subscribe order-events "$notification_arn"
subscribe payment-events "$notification_arn"

awslocal s3 mb s3://easyeats-media-local >/dev/null
awslocal ses verify-email-identity --email-address noreply@easyeats.local >/dev/null

echo "EasyEats local messaging ready."
