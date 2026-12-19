export interface Skill{
    _id : string
    skill_name : string
    is_active : boolean
}

export interface Department{
    _id : string
    department_name : string
    is_active : boolean
    /** Spec 3: false when the department has too few active questions to be assessed. */
    assessment_ready? : boolean
}