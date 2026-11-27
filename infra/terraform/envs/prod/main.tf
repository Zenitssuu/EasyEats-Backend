provider "aws" {
  region = var.aws_region

  default_tags {
    tags = var.default_tags
  }
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = data.aws_region.current.name

  service_names = [
    "user-service",
    "restaurant-service",
    "order-service",
    "payment-service",
    "notification-service",
  ]

  # Logical service key used by the database module -> full service folder name
  db_key_by_service = {
    "user-service"         = "user"
    "restaurant-service"   = "restaurant"
    "order-service"        = "order"
    "payment-service"      = "payment"
    "notification-service" = "notification"
  }

  common_env = {
    AWS_REGION     = local.region
    AWS_ACCOUNT_ID = local.account_id
    NODE_ENV       = "production"
  }

  ecs_config_flag = ["--config=config.ecs.yaml"]
}

# ---------------------------------------------------------------------------
# Network / ECR / messaging / media / database
# ---------------------------------------------------------------------------

module "network" {
  source = "../../modules/network"

  name_prefix          = var.name_prefix
  single_nat_gateway   = var.single_nat_gateway
  enable_nat           = var.enable_nat
  enable_vpc_endpoints = var.enable_vpc_endpoints
}

module "ecr" {
  source = "../../modules/ecr"

  name_prefix   = var.name_prefix
  service_names = local.service_names
}

module "messaging" {
  source = "../../modules/messaging"

  name_prefix = var.name_prefix
}

module "media" {
  source = "../../modules/media"

  name_prefix       = var.name_prefix
  bucket_name       = var.media_bucket_name
  frontend_origin   = var.frontend_origin
  enable_cloudfront = var.enable_cloudfront
  ses_identity      = var.ses_identity
}

module "database" {
  source = "../../modules/database"

  name_prefix                 = var.name_prefix
  vpc_id                      = module.network.vpc_id
  private_subnet_ids          = module.network.private_subnet_ids
  ecs_tasks_security_group_id = module.network.ecs_tasks_security_group_id
  multi_az                    = var.multi_az
}

# PostgreSQL provider talks to RDS as master to create per-service DBs / roles / PostGIS.
# Kept at the env root (not inside the database module) so provider config can use module outputs.
provider "postgresql" {
  host            = module.database.rds_endpoint
  port            = module.database.rds_port
  database        = "postgres"
  username        = module.database.master_username
  password        = module.database.master_password
  sslmode         = "require"
  connect_timeout = 15
  superuser       = false
}

resource "postgresql_role" "app" {
  for_each = module.database.app_databases

  name     = each.value.role
  login    = true
  password = each.value.password
}

resource "postgresql_database" "app" {
  for_each = module.database.app_databases

  name       = each.value.db_name
  owner      = postgresql_role.app[each.key].name
  depends_on = [postgresql_role.app]
}

resource "postgresql_grant" "app_db" {
  for_each = module.database.app_databases

  database    = postgresql_database.app[each.key].name
  role        = postgresql_role.app[each.key].name
  object_type = "database"
  privileges  = ["ALL"]
}

resource "postgresql_extension" "postgis" {
  database   = postgresql_database.app["restaurant"].name
  name       = "postgis"
  depends_on = [postgresql_database.app]
}

# ---------------------------------------------------------------------------
# Shared app secrets (auth + stripe)
# ---------------------------------------------------------------------------

resource "aws_secretsmanager_secret" "stripe_secret_key" {
  name = "${var.name_prefix}/stripe/secret-key"
}

resource "aws_secretsmanager_secret_version" "stripe_secret_key" {
  secret_id     = aws_secretsmanager_secret.stripe_secret_key.id
  secret_string = var.stripe_secret_key
}

resource "aws_secretsmanager_secret" "stripe_webhook_secret" {
  name = "${var.name_prefix}/stripe/webhook-secret"
}

resource "aws_secretsmanager_secret_version" "stripe_webhook_secret" {
  secret_id     = aws_secretsmanager_secret.stripe_webhook_secret.id
  secret_string = var.stripe_webhook_secret
}

locals {
  secret_arns_by_service = {
    "user-service" = [
      module.database.database_url_secret_arns["user"],
    ]
    "restaurant-service" = [
      module.database.database_url_secret_arns["restaurant"],
      module.database.redis_url_secret_arn,
    ]
    "order-service" = [
      module.database.database_url_secret_arns["order"],
    ]
    "payment-service" = [
      module.database.database_url_secret_arns["payment"],
      aws_secretsmanager_secret.stripe_secret_key.arn,
      aws_secretsmanager_secret.stripe_webhook_secret.arn,
    ]
    "notification-service" = [
      module.database.database_url_secret_arns["notification"],
    ]
  }
}

module "iam" {
  source = "../../modules/iam"

  name_prefix                     = var.name_prefix
  secret_arns_by_service          = local.secret_arns_by_service
  user_events_topic_arn           = module.messaging.topic_arns["user-events"]
  order_events_topic_arn          = module.messaging.topic_arns["order-events"]
  payment_events_topic_arn        = module.messaging.topic_arns["payment-events"]
  order_payment_events_queue_arn  = module.messaging.queue_arns["order-payment-events"]
  order_payment_events_dlq_arn    = module.messaging.dlq_arns["order-payment-events"]
  payment_order_events_queue_arn  = module.messaging.queue_arns["payment-order-events"]
  payment_order_events_dlq_arn    = module.messaging.dlq_arns["payment-order-events"]
  notification_events_queue_arn   = module.messaging.queue_arns["notification-events"]
  notification_events_dlq_arn     = module.messaging.dlq_arns["notification-events"]
  media_bucket_arn                = module.media.bucket_arn
  ses_identity_arn                = module.media.ses_identity_arn
}

# ---------------------------------------------------------------------------
# ALB
# ---------------------------------------------------------------------------

module "alb" {
  source = "../../modules/alb"

  name_prefix       = var.name_prefix
  vpc_id            = module.network.vpc_id
  public_subnet_ids = module.network.public_subnet_ids
  security_group_id = module.network.alb_security_group_id
  certificate_arn   = var.certificate_arn

  target_groups = {
    user         = { port = 3001 }
    restaurant   = { port = 3002 }
    order        = { port = 3003 }
    payment      = { port = 3004 }
    notification = { port = 3005 }
  }

  listener_rules = [
    {
      priority         = 10
      path_patterns    = ["/api/v1/users*", "/api/v1/admin/users*"]
      target_group_key = "user"
    },
    {
      priority         = 20
      path_patterns    = ["/api/v1/restaurants*", "/api/v1/owner/restaurants*"]
      target_group_key = "restaurant"
    },
    {
      priority         = 30
      path_patterns    = ["/api/v1/orders*", "/api/v1/owner/orders*"]
      target_group_key = "order"
    },
    {
      priority         = 40
      path_patterns    = ["/api/v1/payments*"]
      target_group_key = "payment"
    },
    {
      priority         = 50
      path_patterns    = ["/healthz"]
      target_group_key = "user"
    },
  ]
}

# ---------------------------------------------------------------------------
# ECS cluster + Service Connect namespace
# ---------------------------------------------------------------------------

resource "aws_ecs_cluster" "this" {
  name = "easyeats-prod"

  setting {
    name  = "containerInsights"
    value = "enabled"
  }

  tags = {
    Name = "easyeats-prod"
  }
}

resource "aws_service_discovery_http_namespace" "this" {
  name        = "easyeats.internal"
  description = "EasyEats Service Connect namespace"

  tags = {
    Name = "${var.name_prefix}-sc"
  }
}

resource "aws_ecs_cluster_capacity_providers" "this" {
  cluster_name = aws_ecs_cluster.this.name

  capacity_providers = ["FARGATE", "FARGATE_SPOT"]

  default_capacity_provider_strategy {
    capacity_provider = "FARGATE"
    weight            = 1
    base              = 1
  }
}

# ---------------------------------------------------------------------------
# Per-(service, program) ECS definitions via locals map
# ---------------------------------------------------------------------------

locals {
  # Shared non-secret env per service image
  env_by_service = {
    "user-service" = merge(local.common_env, {
      AUTH_JWKS_URL = var.auth_jwks_url
      AUTH_ISSUER   = var.auth_issuer
      AUTH_AUDIENCE = var.auth_audience
    })
    "restaurant-service" = merge(local.common_env, {
      AUTH_JWKS_URL         = var.auth_jwks_url
      AUTH_ISSUER           = var.auth_issuer
      AUTH_AUDIENCE         = var.auth_audience
      MEDIA_BUCKET          = module.media.bucket_id
      MEDIA_PUBLIC_BASE_URL = module.media.public_base_url
    })
    "order-service" = merge(local.common_env, {
      AUTH_JWKS_URL                  = var.auth_jwks_url
      AUTH_ISSUER                    = var.auth_issuer
      AUTH_AUDIENCE                  = var.auth_audience
      ORDER_PAYMENT_EVENTS_QUEUE_URL = module.messaging.queue_urls["order-payment-events"]
      RESTAURANT_RPC_URL             = "http://restaurant.easyeats.internal:50052"
    })
    "payment-service" = merge(local.common_env, {
      AUTH_JWKS_URL                 = var.auth_jwks_url
      AUTH_ISSUER                   = var.auth_issuer
      AUTH_AUDIENCE                 = var.auth_audience
      PAYMENT_ORDER_EVENTS_QUEUE_URL = module.messaging.queue_urls["payment-order-events"]
      CHECKOUT_SUCCESS_URL          = var.checkout_success_url
      CHECKOUT_CANCEL_URL           = var.checkout_cancel_url
    })
    "notification-service" = merge(local.common_env, {
      NOTIFICATION_EVENTS_QUEUE_URL = module.messaging.queue_urls["notification-events"]
      EMAIL_FROM                    = var.ses_identity
    })
  }

  secrets_by_service = {
    "user-service" = {
      USER_DATABASE_URL = module.database.database_url_secret_arns["user"]
    }
    "restaurant-service" = {
      RESTAURANT_DATABASE_URL = module.database.database_url_secret_arns["restaurant"]
      RESTAURANT_REDIS_URL    = module.database.redis_url_secret_arn
    }
    "order-service" = {
      ORDER_DATABASE_URL = module.database.database_url_secret_arns["order"]
    }
    "payment-service" = {
      PAYMENT_DATABASE_URL  = module.database.database_url_secret_arns["payment"]
      STRIPE_SECRET_KEY     = aws_secretsmanager_secret.stripe_secret_key.arn
      STRIPE_WEBHOOK_SECRET = aws_secretsmanager_secret.stripe_webhook_secret.arn
    }
    "notification-service" = {
      NOTIFICATION_DATABASE_URL = module.database.database_url_secret_arns["notification"]
    }
  }

  # Running ECS services: name -> config
  programs = {
    user-api = {
      service_name           = "user-service"
      program                = "api"
      container_port         = 3001
      target_group_key       = "user"
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    user-relay = {
      service_name           = "user-service"
      program                = "relay"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    restaurant-api = {
      service_name           = "restaurant-service"
      program                = "api"
      container_port         = 3002
      target_group_key       = "restaurant"
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    restaurant-grpc = {
      service_name              = "restaurant-service"
      program                   = "grpc"
      container_port            = 50052
      target_group_key          = null
      enable_service_connect    = true
      service_connect_advertise = true
      discovery_name            = "restaurant"
    }
    order-api = {
      service_name              = "order-service"
      program                   = "api"
      container_port            = 3003
      target_group_key          = "order"
      enable_service_connect    = true
      service_connect_advertise = false
      discovery_name            = null
    }
    order-relay = {
      service_name           = "order-service"
      program                = "relay"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    order-consumer = {
      service_name           = "order-service"
      program                = "consumer"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    order-expiry = {
      service_name           = "order-service"
      program                = "expiry"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    payment-api = {
      service_name           = "payment-service"
      program                = "api"
      container_port         = 3004
      target_group_key       = "payment"
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    payment-relay = {
      service_name           = "payment-service"
      program                = "relay"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    payment-consumer = {
      service_name           = "payment-service"
      program                = "consumer"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    notification-api = {
      service_name           = "notification-service"
      program                = "api"
      container_port         = 3005
      target_group_key       = "notification"
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
    notification-consumer = {
      service_name           = "notification-service"
      program                = "consumer"
      container_port         = null
      target_group_key       = null
      enable_service_connect = false
      service_connect_advertise = false
      discovery_name         = null
    }
  }
}

module "ecs_program" {
  source   = "../../modules/ecs-service"
  for_each = local.programs

  name               = each.key
  cluster_arn        = aws_ecs_cluster.this.arn
  private_subnet_ids = module.network.private_subnet_ids
  security_group_ids = [module.network.ecs_tasks_security_group_id]
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arns[each.value.service_name]
  image              = "${module.ecr.repository_urls[each.value.service_name]}:${var.image_tag}"
  command                        = concat(["--program=${each.value.program}"], local.ecs_config_flag)
  cpu                            = 256
  memory                         = 512
  use_arm64                      = var.use_arm64
  container_port                 = each.value.container_port
  environment                    = local.env_by_service[each.value.service_name]
  secrets                        = local.secrets_by_service[each.value.service_name]
  target_group_arn               = each.value.target_group_key != null ? module.alb.target_group_arns[each.value.target_group_key] : null
  enable_service_connect         = each.value.enable_service_connect
  service_connect_advertise      = each.value.service_connect_advertise
  service_connect_namespace      = aws_service_discovery_http_namespace.this.arn
  service_connect_discovery_name = each.value.discovery_name
  service_connect_port_name      = "grpc"
  create_service                 = true
  desired_count                  = 1
}

# Migration one-off task definitions (no running service).
# Command: entryPoint ["bun","run","db/migrate.ts"] + command ["up"]
# (replaces the image ENTRYPOINT so we do not invoke entrypoint.ts).
# migrate.ts reads DATABASE_URL; we map the service-specific secret to that name.
# dbmate is fetched via bunx at runtime — requires NAT (enable_nat=true) or a pre-baked binary.

module "ecs_migrate" {
  source   = "../../modules/ecs-service"
  for_each = local.db_key_by_service

  name               = "${replace(each.key, "-service", "")}-migrate"
  cluster_arn        = aws_ecs_cluster.this.arn
  private_subnet_ids = module.network.private_subnet_ids
  security_group_ids = [module.network.ecs_tasks_security_group_id]
  execution_role_arn = module.iam.execution_role_arn
  task_role_arn      = module.iam.task_role_arns[each.key]
  image              = "${module.ecr.repository_urls[each.key]}:${var.image_tag}"
  entry_point        = ["bun", "run", "db/migrate.ts"]
  command            = ["up"]
  cpu                = 256
  memory             = 512
  use_arm64          = var.use_arm64
  environment        = local.common_env
  secrets = {
    DATABASE_URL = module.database.database_url_secret_arns[each.value]
  }
  create_service = false
  desired_count  = 0
}
