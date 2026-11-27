output "bucket_id" {
  description = "Media S3 bucket name"
  value       = aws_s3_bucket.media.id
}

output "bucket_arn" {
  description = "Media S3 bucket ARN"
  value       = aws_s3_bucket.media.arn
}

output "bucket_regional_domain_name" {
  description = "Regional domain name of the media bucket"
  value       = aws_s3_bucket.media.bucket_regional_domain_name
}

output "cloudfront_domain_name" {
  description = "CloudFront domain name (null when disabled)"
  value       = var.enable_cloudfront ? aws_cloudfront_distribution.media[0].domain_name : null
}

output "public_base_url" {
  description = "Base URL for public media reads (CloudFront or S3 regional)"
  value = var.enable_cloudfront ? "https://${aws_cloudfront_distribution.media[0].domain_name}" : (
    "https://${aws_s3_bucket.media.bucket_regional_domain_name}"
  )
}

output "ses_identity_arn" {
  description = "SES email identity ARN"
  value       = aws_sesv2_email_identity.from.arn
}

output "ses_identity" {
  description = "SES email/domain identity string"
  value       = aws_sesv2_email_identity.from.email_identity
}
