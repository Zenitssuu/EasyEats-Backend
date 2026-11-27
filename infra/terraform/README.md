# EasyEats Terraform

Infrastructure for the EasyEats production environment in `ap-south-1`: VPC, ECR, RDS PostgreSQL 16 + PostGIS, ElastiCache Redis, SNS/SQS, S3/SES, ALB, and ECS Fargate services.

## Layout

```
infra/terraform/
  modules/
    network/      # VPC, subnets, NAT (optional), VPC endpoints, SGs
    ecr/          # One repository per service
    database/     # RDS + logical DBs/roles via cyrilgdn/postgresql + Redis
    messaging/    # SNS topics, SQS queues/DLQs, subscriptions
    media/        # S3 media bucket, optional CloudFront, SES identity
    alb/          # Public ALB + path-based routing
    iam/          # Execution role + least-privilege task roles
    ecs-service/  # Reusable Fargate task def + service
  envs/prod/      # Wired composition for production
```

## Bootstrap state backend

Create once (outside Terraform, or with a tiny bootstrap stack):

```bash
aws s3 mb s3://easyeats-terraform-state --region ap-south-1
aws s3api put-bucket-versioning --bucket easyeats-terraform-state \
  --versioning-configuration Status=Enabled
aws s3api put-bucket-encryption --bucket easyeats-terraform-state \
  --server-side-encryption-configuration \
  '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
aws dynamodb create-table \
  --table-name easyeats-terraform-locks \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --region ap-south-1
```

Adjust `envs/prod/backend.tf` if you use different bucket/table names.

## Apply

```bash
cd infra/terraform/envs/prod
cp terraform.tfvars.example terraform.tfvars   # edit secrets / origins
terraform init
terraform plan
terraform apply
```

Requirements: Terraform `>= 1.7`, AWS credentials with rights to create the resources above, and network reachability from the machine running Terraform to the private RDS endpoint when applying logical DB resources (VPN, bastion, or temporary public access). The `cyrilgdn/postgresql` provider creates `user_db`, `restaurant_db`, `order_db`, `payment_db`, `notification_db`, app roles, and `CREATE EXTENSION postgis` on `restaurant_db`.

If the first apply fails because the postgresql provider cannot yet resolve the RDS endpoint, apply in two steps:

```bash
terraform apply -target=module.database
terraform apply
```

## Migrations

Schema migrations are **not** run on container start. Each service has a one-off task definition (`user-migrate`, `restaurant-migrate`, …) with:

- `entryPoint = ["bun", "run", "db/migrate.ts"]`
- `command = ["up"]`
- `DATABASE_URL` from Secrets Manager

CI (`scripts/deploy-service.sh`) runs these via `aws ecs run-task` before forcing a new deployment. `db/migrate.ts` shells out to `bunx dbmate`, so migrate tasks need outbound internet (default `enable_nat = true`).

## Cost (rough POC, ap-south-1)

| Resource                        | Approx / month |
| ------------------------------- | -------------- |
| NAT gateway (1) + data          | ~$35+          |
| RDS `db.t4g.micro` single-AZ    | ~$15           |
| ElastiCache `cache.t4g.micro`   | ~$12           |
| ALB                             | ~$20+          |
| Fargate 13×(0.25 vCPU / 0.5 GB) | ~$40–60        |
| VPC interface endpoints (6)     | ~$40           |
| ECR / S3 / SNS / SQS / Secrets  | low            |

**Tip:** Prefer VPC endpoints (`enable_vpc_endpoints = true`) and keep a single NAT for migrate/`bunx` egress. Set `enable_nat = false` only if you bake `dbmate` into the image and do not need other egress. ARM64 (`use_arm64 = true`) is the default for cheaper Fargate.

## Outputs of interest

- `alb_dns_name` — point DNS here
- `ecr_repository_urls` — CI push targets
- `ecs_cluster_name` / `ecs_service_names` — deploy targets
- `migrate_task_families` — one-off migration task families
