-- One logical database per service (database-per-service isolation, same as the RDS layout in production).
CREATE DATABASE user_db;
CREATE DATABASE restaurant_db;
CREATE DATABASE order_db;
CREATE DATABASE payment_db;
CREATE DATABASE notification_db;

\c restaurant_db
CREATE EXTENSION IF NOT EXISTS postgis;
