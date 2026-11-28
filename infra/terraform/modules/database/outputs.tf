output "rds_endpoint" {
  description = "RDS hostname"
  value       = aws_db_instance.this.address
}

output "rds_port" {
  description = "RDS port"
  value       = aws_db_instance.this.port
}

output "master_username" {
  description = "RDS master username"
  value       = var.master_username
}

output "master_password" {
  description = "RDS master password (for the postgresql provider)"
  value       = random_password.master.result
  sensitive   = true
}

output "rds_security_group_id" {
  description = "RDS security group ID"
  value       = aws_security_group.rds.id
}

output "master_secret_arn" {
  description = "Secrets Manager ARN for the master credentials"
  value       = aws_secretsmanager_secret.master.arn
}

output "database_url_secret_arns" {
  description = "Map of service key to DATABASE URL secret ARN"
  value       = { for k, s in aws_secretsmanager_secret.app_database_url : k => s.arn }
}

output "redis_url_secret_arn" {
  description = "Secrets Manager ARN for the Redis URL"
  value       = aws_secretsmanager_secret.redis_url.arn
}

output "redis_endpoint" {
  description = "ElastiCache Redis primary endpoint hostname"
  value       = aws_elasticache_cluster.this.cache_nodes[0].address
}

output "app_databases" {
  description = "Logical DB definitions (name + role + password) for the postgresql provider"
  sensitive   = true
  value = {
    for k, v in var.databases : k => {
      db_name  = v.db_name
      role     = v.role
      password = random_password.app[k].result
    }
  }
}
