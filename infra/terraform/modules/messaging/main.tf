locals {
  topics = toset(["user-events", "order-events", "payment-events"])

  queues = {
    payment-order-events = {
      topic = "order-events"
    }
    order-payment-events = {
      topic = "payment-events"
    }
    notification-events = {
      # subscribed to all three topics below
      topic = null
    }
  }

  notification_topics = ["user-events", "order-events", "payment-events"]
}

resource "aws_sns_topic" "this" {
  for_each = local.topics

  name = each.value

  tags = {
    Name = "${var.name_prefix}-${each.value}"
  }
}

resource "aws_sqs_queue" "dlq" {
  for_each = local.queues

  name                      = "${each.key}-dlq"
  message_retention_seconds = 1209600 # 14 days
  sqs_managed_sse_enabled   = true

  tags = {
    Name = "${var.name_prefix}-${each.key}-dlq"
  }
}

resource "aws_sqs_queue" "this" {
  for_each = local.queues

  name                       = each.key
  visibility_timeout_seconds = 60
  message_retention_seconds  = 345600 # 4 days
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dlq[each.key].arn
    maxReceiveCount     = 3
  })

  tags = {
    Name = "${var.name_prefix}-${each.key}"
  }
}

resource "aws_sns_topic_subscription" "single" {
  for_each = {
    for name, q in local.queues : name => q.topic if q.topic != null
  }

  topic_arn            = aws_sns_topic.this[each.value].arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.this[each.key].arn
  raw_message_delivery = false
}

resource "aws_sns_topic_subscription" "notification" {
  for_each = toset(local.notification_topics)

  topic_arn            = aws_sns_topic.this[each.value].arn
  protocol             = "sqs"
  endpoint             = aws_sqs_queue.this["notification-events"].arn
  raw_message_delivery = false
}

data "aws_iam_policy_document" "queue_policy" {
  for_each = local.queues

  statement {
    sid    = "AllowSNSPublish"
    effect = "Allow"

    principals {
      type        = "Service"
      identifiers = ["sns.amazonaws.com"]
    }

    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.this[each.key].arn]

    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values = each.key == "notification-events" ? [
        for t in local.notification_topics : aws_sns_topic.this[t].arn
        ] : [
        aws_sns_topic.this[each.value.topic].arn
      ]
    }
  }
}

resource "aws_sqs_queue_policy" "this" {
  for_each = local.queues

  queue_url = aws_sqs_queue.this[each.key].id
  policy   = data.aws_iam_policy_document.queue_policy[each.key].json
}
