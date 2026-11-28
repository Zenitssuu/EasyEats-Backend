data "aws_iam_policy_document" "ecs_assume" {
  statement {
    effect  = "Allow"
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# --- Task execution role (shared): ECR pull, logs, secrets ---

resource "aws_iam_role" "execution" {
  name               = "${var.name_prefix}-ecs-execution"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json

  tags = {
    Name = "${var.name_prefix}-ecs-execution"
  }
}

data "aws_iam_policy_document" "execution" {
  statement {
    sid    = "EcrPull"
    effect = "Allow"
    actions = [
      "ecr:GetAuthorizationToken",
      "ecr:BatchCheckLayerAvailability",
      "ecr:GetDownloadUrlForLayer",
      "ecr:BatchGetImage",
    ]
    resources = ["*"]
  }

  statement {
    sid       = "Logs"
    effect    = "Allow"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["*"]
  }

  statement {
    sid     = "SecretsRead"
    effect  = "Allow"
    actions = ["secretsmanager:GetSecretValue"]
    resources = distinct(flatten([
      for arns in values(var.secret_arns_by_service) : arns
    ]))
  }
}

resource "aws_iam_role_policy" "execution" {
  name   = "${var.name_prefix}-ecs-execution"
  role   = aws_iam_role.execution.id
  policy = data.aws_iam_policy_document.execution.json
}

# --- Per-service task roles ---

resource "aws_iam_role" "user" {
  name               = "${var.name_prefix}-task-user"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

data "aws_iam_policy_document" "user" {
  statement {
    sid       = "PublishUserEvents"
    effect    = "Allow"
    actions   = ["sns:Publish"]
    resources = [var.user_events_topic_arn]
  }
}

resource "aws_iam_role_policy" "user" {
  name   = "${var.name_prefix}-task-user"
  role   = aws_iam_role.user.id
  policy = data.aws_iam_policy_document.user.json
}

resource "aws_iam_role" "restaurant" {
  name               = "${var.name_prefix}-task-restaurant"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

data "aws_iam_policy_document" "restaurant" {
  statement {
    sid       = "PutRestaurantMedia"
    effect    = "Allow"
    actions   = ["s3:PutObject"]
    resources = ["${var.media_bucket_arn}/restaurants/*"]
  }
}

resource "aws_iam_role_policy" "restaurant" {
  name   = "${var.name_prefix}-task-restaurant"
  role   = aws_iam_role.restaurant.id
  policy = data.aws_iam_policy_document.restaurant.json
}

resource "aws_iam_role" "order" {
  name               = "${var.name_prefix}-task-order"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

data "aws_iam_policy_document" "order" {
  statement {
    sid       = "PublishOrderEvents"
    effect    = "Allow"
    actions   = ["sns:Publish"]
    resources = [var.order_events_topic_arn]
  }

  statement {
    sid    = "ConsumePaymentEvents"
    effect = "Allow"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      var.order_payment_events_queue_arn,
      var.order_payment_events_dlq_arn,
    ]
  }
}

resource "aws_iam_role_policy" "order" {
  name   = "${var.name_prefix}-task-order"
  role   = aws_iam_role.order.id
  policy = data.aws_iam_policy_document.order.json
}

resource "aws_iam_role" "payment" {
  name               = "${var.name_prefix}-task-payment"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

data "aws_iam_policy_document" "payment" {
  statement {
    sid       = "PublishPaymentEvents"
    effect    = "Allow"
    actions   = ["sns:Publish"]
    resources = [var.payment_events_topic_arn]
  }

  statement {
    sid    = "ConsumeOrderEvents"
    effect = "Allow"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      var.payment_order_events_queue_arn,
      var.payment_order_events_dlq_arn,
    ]
  }
}

resource "aws_iam_role_policy" "payment" {
  name   = "${var.name_prefix}-task-payment"
  role   = aws_iam_role.payment.id
  policy = data.aws_iam_policy_document.payment.json
}

resource "aws_iam_role" "notification" {
  name               = "${var.name_prefix}-task-notification"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

data "aws_iam_policy_document" "notification" {
  statement {
    sid    = "ConsumeNotificationEvents"
    effect = "Allow"
    actions = [
      "sqs:ReceiveMessage",
      "sqs:DeleteMessage",
      "sqs:ChangeMessageVisibility",
      "sqs:GetQueueAttributes",
    ]
    resources = [
      var.notification_events_queue_arn,
      var.notification_events_dlq_arn,
    ]
  }

  statement {
    sid    = "SendEmail"
    effect = "Allow"
    actions = [
      "ses:SendEmail",
      "ses:SendRawEmail",
    ]
    resources = [var.ses_identity_arn]
  }
}

resource "aws_iam_role_policy" "notification" {
  name   = "${var.name_prefix}-task-notification"
  role   = aws_iam_role.notification.id
  policy = data.aws_iam_policy_document.notification.json
}
