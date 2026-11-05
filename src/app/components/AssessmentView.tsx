import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { AssessmentRunner } from './AssessmentRunner';
import { Loader2 } from 'lucide-react';
import { useCandidateAssessment } from '../hooks/useAssessment';
import { axiosPost } from '../lib/api';
import { Button } from './ui/button';

export const AssessmentView: React.FC = () => {
  const { department } = useParams<{ department: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const {data : assessmentData, isLoading : assessmentLoading, isError, error} = useCandidateAssessment(department)

  const handleCompleteAssessment = async(
    answers: { question: string; selected_option: number; }[]
  ) => {
    if (!user || !assessmentData) return;
    const result = await axiosPost(`assessment/${assessmentData.assessment_id}/submit`,{answers},true)

    navigate('/result', { state: { result } });
  };

  if (assessmentLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-slate-900">Preparing Assessment...</h2>
          <p className="text-slate-500 mt-2">Our AI is curating a unique scenario-based test for you.</p>
        </div>
      </div>
    );
  }

  if (isError || !assessmentData?.questions?.length) {
    const message = error instanceof Error
      ? error.message
      : 'No questions are available for this assessment.';
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 px-6">
        <div className="text-center max-w-md">
          <h2 className="text-xl font-semibold text-slate-900">Unable to open this assessment</h2>
          <p className="text-slate-500 mt-2">{message}</p>
          <Button className="mt-6" onClick={() => navigate('/jobs')}>Back to jobs</Button>
        </div>
      </div>
    );
  }

  return (
    <AssessmentRunner 
      questions={assessmentData?.questions}
      department={assessmentData?.department_name} 
      onComplete={handleCompleteAssessment}
      onCancel={() => navigate('/dashboard')}
    />
  );
};
