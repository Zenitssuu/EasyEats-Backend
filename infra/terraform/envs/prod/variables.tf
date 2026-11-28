variable "aws_region" {
  description = "AWS region"
  type        = string
  default     = "ap-south-1"
}

variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
  default     = "easyeats-prod"
}

variable "image_tag" {
  description = "Container image tag to deploy (CI sets this to the git SHA)"
  type        = string
  default     = "latest"
}

variable "certificate_arn" {
  description = "ACM certificate ARN for the ALB HTTPS listener (empty = HTTP-only POC)"
  type        = string
  default     = ""
}

variable "frontend_origin" {
  description = "Frontend origin for media bucket CORS"
  type        = string
}

variable "ses_identity" {
  description = "SES from-address email or domain identity"
  type        = string
}

variable "media_bucket_name" {
  description = "Globally unique S3 bucket name for media"
  type        = string
}

variable "enable_cloudfront" {
  description = "Enable CloudFront in front of the media bucket"
  type        = bool
  default     = false
}

variable "enable_nat" {
  description = "Create a NAT gateway (needed for bunx dbmate on migrate tasks / arbitrary egress)"
  type        = bool
  default     = true
}

variable "single_nat_gateway" {
  description = "Use a single NAT gateway for the POC"
  type        = bool
  default     = true
}

variable "enable_vpc_endpoints" {
  description = "Create VPC endpoints for SQS/SNS/S3/ECR/Logs/Secrets"
  type        = bool
  default     = true
}

variable "multi_az" {
  description = "Enable RDS Multi-AZ"
  type        = bool
  default     = false
}

variable "use_arm64" {
  description = "Run Fargate tasks on ARM64 (Graviton)"
  type        = bool
  default     = true
}

variable "auth_jwks_url" {
  description = "OIDC JWKS URL"
  type        = string
}

variable "auth_issuer" {
  description = "OIDC issuer"
  type        = string
}

variable "auth_audience" {
  description = "OIDC audience"
  type        = string
}

variable "checkout_success_url" {
  description = "Stripe checkout success URL template"
  type        = string
}

variable "checkout_cancel_url" {
  description = "Stripe checkout cancel URL"
  type        = string
}

variable "stripe_secret_key" {
  description = "Stripe secret key (stored in Secrets Manager)"
  type        = string
  sensitive   = true
}

variable "stripe_webhook_secret" {
  description = "Stripe webhook signing secret (stored in Secrets Manager)"
  type        = string
  sensitive   = true
}

variable "default_tags" {
  description = "Default tags applied to all resources"
  type        = map(string)
  default = {
    Project     = "easyeats"
    Environment = "prod"
    ManagedBy   = "terraform"
  }
}
