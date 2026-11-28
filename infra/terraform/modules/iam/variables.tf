variable "name_prefix" {
  description = "Prefix for IAM role/policy names"
  type        = string
}

variable "secret_arns_by_service" {
  description = "Map of service name to list of Secrets Manager ARNs the execution role may read"
  type        = map(list(string))
}

variable "user_events_topic_arn" {
  description = "SNS topic ARN for user-events"
  type        = string
}

variable "order_events_topic_arn" {
  description = "SNS topic ARN for order-events"
  type        = string
}

variable "payment_events_topic_arn" {
  description = "SNS topic ARN for payment-events"
  type        = string
}

variable "order_payment_events_queue_arn" {
  description = "SQS ARN for order-payment-events"
  type        = string
}

variable "order_payment_events_dlq_arn" {
  description = "SQS ARN for order-payment-events DLQ"
  type        = string
}

variable "payment_order_events_queue_arn" {
  description = "SQS ARN for payment-order-events"
  type        = string
}

variable "payment_order_events_dlq_arn" {
  description = "SQS ARN for payment-order-events DLQ"
  type        = string
}

variable "notification_events_queue_arn" {
  description = "SQS ARN for notification-events"
  type        = string
}

variable "notification_events_dlq_arn" {
  description = "SQS ARN for notification-events DLQ"
  type        = string
}

variable "media_bucket_arn" {
  description = "Media S3 bucket ARN"
  type        = string
}

variable "ses_identity_arn" {
  description = "SES identity ARN for SendEmail"
  type        = string
}
