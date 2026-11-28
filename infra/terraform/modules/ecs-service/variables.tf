variable "name" {
  description = "ECS service / family name (e.g. user-api)"
  type        = string
}

variable "cluster_arn" {
  description = "ECS cluster ARN"
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for the service"
  type        = list(string)
}

variable "security_group_ids" {
  description = "Security groups for the tasks"
  type        = list(string)
}

variable "execution_role_arn" {
  description = "Task execution role ARN"
  type        = string
}

variable "task_role_arn" {
  description = "Task role ARN"
  type        = string
}

variable "image" {
  description = "Container image URI (including tag)"
  type        = string
}

variable "command" {
  description = "Container command override (e.g. [\"--program=api\", \"--config=config.ecs.yaml\"])"
  type        = list(string)
  default     = ["--program=api"]
}

variable "entry_point" {
  description = "Optional entryPoint override (used for migrate tasks)"
  type        = list(string)
  default     = null
}

variable "cpu" {
  description = "Task CPU units"
  type        = number
  default     = 256
}

variable "memory" {
  description = "Task memory MiB"
  type        = number
  default     = 512
}

variable "use_arm64" {
  description = "Use linux/arm64 (Graviton) for lower cost"
  type        = bool
  default     = true
}

variable "container_port" {
  description = "Container port to expose (null = none)"
  type        = number
  default     = null
}

variable "environment" {
  description = "Non-secret environment variables"
  type        = map(string)
  default     = {}
}

variable "secrets" {
  description = "Map of env var name to Secrets Manager ARN (optionally with :jsonKey::)"
  type        = map(string)
  default     = {}
}

variable "target_group_arn" {
  description = "ALB target group ARN to attach (api only); null skips load balancer"
  type        = string
  default     = null
}

variable "enable_service_connect" {
  description = "Join the Service Connect namespace (client and/or server)"
  type        = bool
  default     = false
}

variable "service_connect_namespace" {
  description = "Cloud Map / Service Connect namespace ARN or name"
  type        = string
  default     = "easyeats.internal"
}

variable "service_connect_port_name" {
  description = "Port name for Service Connect (e.g. grpc); required when advertising"
  type        = string
  default     = "grpc"
}

variable "service_connect_discovery_name" {
  description = "Discovery name clients use (e.g. restaurant). Null = client-only."
  type        = string
  default     = null
}

variable "service_connect_advertise" {
  description = "Advertise a service in the namespace (grpc server). Client-only when false."
  type        = bool
  default     = false
}

variable "desired_count" {
  description = "Desired task count (0 for migrate-only task definitions without a running service)"
  type        = number
  default     = 1
}

variable "create_service" {
  description = "Create an ECS service (false = task definition only, for one-off migrate)"
  type        = bool
  default     = true
}

variable "log_retention_days" {
  description = "CloudWatch log retention in days"
  type        = number
  default     = 14
}
