output "topic_arns" {
  description = "Map of SNS topic name to ARN"
  value       = { for k, t in aws_sns_topic.this : k => t.arn }
}

output "queue_urls" {
  description = "Map of SQS queue name to URL"
  value       = { for k, q in aws_sqs_queue.this : k => q.url }
}

output "queue_arns" {
  description = "Map of SQS queue name to ARN"
  value       = { for k, q in aws_sqs_queue.this : k => q.arn }
}

output "dlq_arns" {
  description = "Map of primary queue name to DLQ ARN"
  value       = { for k, q in aws_sqs_queue.dlq : k => q.arn }
}

output "dlq_urls" {
  description = "Map of primary queue name to DLQ URL"
  value       = { for k, q in aws_sqs_queue.dlq : k => q.url }
}
