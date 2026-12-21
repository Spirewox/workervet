import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { axiosPost } from '../lib/api';
import { useCandidateAssessment } from '../hooks/useAssessment';
import { AssessmentRunner, type TestAnswer } from './AssessmentRunner';
import { Loader } from './brand/Loader';

export const AssessmentView: React.FC = () => {
  // A department's test at /assessment/:department, or one trait's at /assessment/trait/:skill.
  const { department, skill } = useParams<{ department?: string; skill?: string }>();
  const navigate = useNavigate();
  const { data: test, isLoading } = useCandidateAssessment(skill ? `trait/${encodeURIComponent(skill)}` : department ?? '');

  const submit = async (answers: TestAnswer[]) => {
    if (!test) return;
    const result = await axiosPost(`assessment/${test.assessment_id}/submit`, { answers }, true);
    navigate('/result', { state: { result } });
  };

  if (isLoading) return <Loader full label="Preparing your test" />;

  return (
    <AssessmentRunner
      questions={test?.questions}
      department={test?.skill_name ?? test?.department_name ?? 'Character'}
      onComplete={submit}
      onCancel={() => navigate('/dashboard')}
    />
  );
};
