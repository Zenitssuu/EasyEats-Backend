variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "bucket_name" {
  description = "S3 bucket name (globally unique)"
  type        = string
}

variable "frontend_origin" {
  description = "Frontend origin allowed for CORS PUT (e.g. https://app.easyeats.example)"
  type        = string
}

variable "enable_cloudfront" {
  description = "Put CloudFront with OAC in front of the media bucket"
  type        = bool
  default     = false
}

variable "ses_identity" {
  description = "SES email or domain identity for the from-address (e.g. noreply@easyeats.example)"
  type        = string
}
