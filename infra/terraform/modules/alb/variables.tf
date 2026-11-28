variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID"
  type        = string
}

variable "public_subnet_ids" {
  description = "Public subnet IDs for the ALB"
  type        = list(string)
}

variable "security_group_id" {
  description = "ALB security group ID"
  type        = string
}

variable "certificate_arn" {
  description = "ACM certificate ARN for HTTPS. Empty string = HTTP-only POC listener."
  type        = string
  default     = ""
}

variable "target_groups" {
  description = "Map of logical name to target group settings (api services)"
  type = map(object({
    port              = number
    health_check_path = optional(string, "/healthz")
  }))
}

variable "listener_rules" {
  description = "Path-based forwarding rules (priority must be unique)"
  type = list(object({
    priority         = number
    path_patterns    = list(string)
    target_group_key = string
  }))
}
