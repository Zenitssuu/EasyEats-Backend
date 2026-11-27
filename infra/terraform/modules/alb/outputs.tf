output "alb_arn" {
  description = "ALB ARN"
  value       = aws_lb.this.arn
}

output "alb_dns_name" {
  description = "ALB DNS name"
  value       = aws_lb.this.dns_name
}

output "alb_zone_id" {
  description = "ALB hosted zone ID"
  value       = aws_lb.this.zone_id
}

output "target_group_arns" {
  description = "Map of target group key to ARN"
  value       = { for k, tg in aws_lb_target_group.this : k => tg.arn }
}

output "http_listener_arn" {
  description = "HTTP listener ARN"
  value       = aws_lb_listener.http.arn
}

output "https_listener_arn" {
  description = "HTTPS listener ARN (null when certificate not set)"
  value       = var.certificate_arn != "" ? aws_lb_listener.https[0].arn : null
}
