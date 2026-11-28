variable "name_prefix" {
  description = "Prefix for repository names"
  type        = string
}

variable "service_names" {
  description = "Service names that each get an ECR repository"
  type        = list(string)
}

variable "keep_image_count" {
  description = "Lifecycle policy: keep the N most recent images"
  type        = number
  default     = 10
}
