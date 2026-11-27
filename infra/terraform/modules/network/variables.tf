variable "name_prefix" {
  description = "Prefix for resource names (e.g. easyeats-prod)"
  type        = string
}

variable "vpc_cidr" {
  description = "CIDR block for the VPC"
  type        = string
  default     = "10.20.0.0/16"
}

variable "az_count" {
  description = "Number of availability zones (minimum 2)"
  type        = number
  default     = 2

  validation {
    condition     = var.az_count >= 2
    error_message = "At least 2 AZs are required."
  }
}

variable "single_nat_gateway" {
  description = "Use a single NAT gateway (cheaper POC). Ignored when enable_nat is false."
  type        = bool
  default     = true
}

variable "enable_nat" {
  description = "Create NAT gateway(s) for private subnet egress. Prefer VPC endpoints when false."
  type        = bool
  default     = false
}

variable "enable_vpc_endpoints" {
  description = "Create interface/gateway VPC endpoints so tasks can reach AWS APIs without NAT"
  type        = bool
  default     = true
}
