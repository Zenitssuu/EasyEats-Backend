output "alb_dns_name" {
  description = "Public ALB DNS name"
  value       = module.alb.alb_dns_name
}

output "ecr_repository_urls" {
  description = "Map of service name to ECR repository URL"
  value       = module.ecr.repository_urls
}

output "ecs_cluster_name" {
  description = "ECS cluster name"
  value       = aws_ecs_cluster.this.name
}

output "ecs_service_names" {
  description = "Names of running ECS services"
  value       = [for k, m in module.ecs_program : m.service_name]
}

output "migrate_task_families" {
  description = "Migration task definition families (one-off run-task)"
  value       = { for k, m in module.ecs_migrate : k => m.task_definition_family }
}

output "queue_urls" {
  description = "SQS queue URLs"
  value       = module.messaging.queue_urls
}

output "topic_arns" {
  description = "SNS topic ARNs"
  value       = module.messaging.topic_arns
}

output "media_bucket" {
  description = "Media S3 bucket name"
  value       = module.media.bucket_id
}

output "media_public_base_url" {
  description = "Public base URL for media"
  value       = module.media.public_base_url
}
