variable "name_prefix" {
  description = "Prefix for resource names"
  type        = string
}

variable "vpc_id" {
  description = "VPC ID"
  type        = string
}

variable "private_subnet_ids" {
  description = "Private subnet IDs for the DB subnet group"
  type        = list(string)
}

variable "ecs_tasks_security_group_id" {
  description = "ECS tasks security group allowed to connect on 5432"
  type        = string
}

variable "instance_class" {
  description = "RDS instance class"
  type        = string
  default     = "db.t4g.micro"
}

variable "multi_az" {
  description = "Enable Multi-AZ for RDS"
  type        = bool
  default     = false
}

variable "allocated_storage" {
  description = "Allocated storage in GiB"
  type        = number
  default     = 20
}

variable "engine_version" {
  description = "PostgreSQL engine version"
  type        = string
  default     = "16"
}

variable "master_username" {
  description = "RDS master username"
  type        = string
  default     = "easyeats"
}

variable "databases" {
  description = "Logical database names and app role names (one per service)"
  type = map(object({
    db_name  = string
    role     = string
    password = optional(string)
  }))
  default = {
    user = {
      db_name = "user_db"
      role    = "user_app"
    }
    restaurant = {
      db_name = "restaurant_db"
      role    = "restaurant_app"
    }
    order = {
      db_name = "order_db"
      role    = "order_app"
    }
    payment = {
      db_name = "payment_db"
      role    = "payment_app"
    }
    notification = {
      db_name = "notification_db"
      role    = "notification_app"
    }
  }
}
