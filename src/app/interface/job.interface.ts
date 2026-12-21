import { Department } from "./settings.interface";

export interface IJob {
  _id?: string;

  job_title: string;
  job_description: string;

  department: string | Department;

  /** Who is hiring, as candidates see it. */
  employer_name?: string;
  /** The illustrated icon chosen for the job. Left out, its title suggests one. */
  icon?: string;

  requirements?: string[];
  location?: string;
  salary_range?: string;

  is_active?: boolean;
  application_count?: number;

  is_certified ?: boolean,
  is_applied ?: boolean,

  createdAt?: Date;
  updatedAt?: Date;
}