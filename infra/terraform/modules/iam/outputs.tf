output "execution_role_arn" {
  description = "Shared ECS task execution role ARN"
  value       = aws_iam_role.execution.arn
}

output "task_role_arns" {
  description = "Map of service name to task role ARN"
  value = {
    user-service         = aws_iam_role.user.arn
    restaurant-service   = aws_iam_role.restaurant.arn
    order-service        = aws_iam_role.order.arn
    payment-service      = aws_iam_role.payment.arn
    notification-service = aws_iam_role.notification.arn
  }
}
