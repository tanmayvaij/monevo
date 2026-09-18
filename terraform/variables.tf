/**
 * Input Variables
 * 
 * This file defines all the configurable variables for this Terraform module.
 * Rather than hardcoding project IDs or region names throughout the code,
 * they are defined here to make the codebase reusable for other projects.
 */

variable "project_id" {
  description = "Google Cloud Project ID"
  type        = string
  default     = "project-e0840a4c-fbad-452d-904"
}

variable "region" {
  description = "Google Cloud Region"
  type        = string
  default     = "europe-west1"
}

variable "app_name" {
  description = "Application Name (used for resource naming)"
  type        = string
  default     = "monevo"
}

variable "github_repo" {
  description = "GitHub Repository Name (e.g. org/repo)"
  type        = string
  default     = "tanmayvaij/monevo"
}

variable "secrets" {
  description = "List of secret names to create in Secret Manager"
  type        = list(string)
  default     = [
    "DATABASE_URL",
    "SECRET_KEY",
    "ALGORITHM",
    "ACCESS_TOKEN_EXPIRE_MINUTES",
    "GEMINI_API_KEY",
    "RESEND_API_KEY"
  ]
}

variable "workload_identity_pool_name" {
  description = "The full resource name of the Workload Identity Pool"
  type        = string
  default     = "projects/495375727713/locations/global/workloadIdentityPools/github-actions-pool-tf"
}
