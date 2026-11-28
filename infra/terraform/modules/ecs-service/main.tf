resource "aws_cloudwatch_log_group" "this" {
  name              = "/ecs/${var.name}"
  retention_in_days = var.log_retention_days

  tags = {
    Name = var.name
  }
}

locals {
  port_mappings = var.container_port == null ? [] : [
    merge(
      {
        containerPort = var.container_port
        hostPort      = var.container_port
        protocol      = "tcp"
      },
      var.service_connect_advertise ? { name = var.service_connect_port_name, appProtocol = "http" } : {}
    )
  ]

  container_definition = merge(
    {
      name      = var.name
      image     = var.image
      essential = true
      command   = var.command
      environment = [
        for k, v in var.environment : {
          name  = k
          value = v
        }
      ]
      secrets = [
        for k, v in var.secrets : {
          name      = k
          valueFrom = v
        }
      ]
      portMappings = local.port_mappings
      logConfiguration = {
        logDriver = "awslogs"
        options = {
          "awslogs-group"         = aws_cloudwatch_log_group.this.name
          "awslogs-region"        = data.aws_region.current.name
          "awslogs-stream-prefix" = "ecs"
        }
      }
    },
    var.entry_point != null ? { entryPoint = var.entry_point } : {}
  )
}

data "aws_region" "current" {}

resource "aws_ecs_task_definition" "this" {
  family                   = var.name
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = var.cpu
  memory                   = var.memory
  execution_role_arn       = var.execution_role_arn
  task_role_arn            = var.task_role_arn

  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = var.use_arm64 ? "ARM64" : "X86_64"
  }

  container_definitions = jsonencode([local.container_definition])

  tags = {
    Name = var.name
  }
}

resource "aws_ecs_service" "this" {
  count = var.create_service ? 1 : 0

  name            = var.name
  cluster         = var.cluster_arn
  task_definition = aws_ecs_task_definition.this.arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = var.private_subnet_ids
    security_groups  = var.security_group_ids
    assign_public_ip = false
  }

  dynamic "load_balancer" {
    for_each = var.target_group_arn != null ? [1] : []
    content {
      target_group_arn = var.target_group_arn
      container_name   = var.name
      container_port   = var.container_port
    }
  }

  dynamic "service_connect_configuration" {
    for_each = var.enable_service_connect ? [1] : []
    content {
      enabled   = true
      namespace = var.service_connect_namespace

      dynamic "service" {
        for_each = var.service_connect_advertise ? [1] : []
        content {
          port_name      = var.service_connect_port_name
          discovery_name = coalesce(var.service_connect_discovery_name, var.name)

          client_alias {
            port     = var.container_port
            dns_name = coalesce(var.service_connect_discovery_name, var.name)
          }
        }
      }
    }
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  lifecycle {
    ignore_changes = [desired_count, task_definition]
  }

  tags = {
    Name = var.name
  }
}
