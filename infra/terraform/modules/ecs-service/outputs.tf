output "service_name" {
  description = "ECS service name (null when create_service is false)"
  value       = var.create_service ? aws_ecs_service.this[0].name : null
}

output "service_id" {
  description = "ECS service ID"
  value       = var.create_service ? aws_ecs_service.this[0].id : null
}

output "task_definition_arn" {
  description = "Task definition ARN"
  value       = aws_ecs_task_definition.this.arn
}

output "task_definition_family" {
  description = "Task definition family"
  value       = aws_ecs_task_definition.this.family
}

output "log_group_name" {
  description = "CloudWatch log group name"
  value       = aws_cloudwatch_log_group.this.name
}
