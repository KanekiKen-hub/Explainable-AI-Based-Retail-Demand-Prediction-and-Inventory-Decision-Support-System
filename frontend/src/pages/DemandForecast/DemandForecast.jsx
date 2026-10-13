import React, { useState } from 'react';
import PredictionForm from '../../components/prediction/PredictionForm';
import PredictionResult from '../../components/prediction/PredictionResult';

export default function DemandForecast() {
  const [predictionResult, setPredictionResult] = useState(null);

  return (
    <div className="page-container">
      <div className="prediction-layout">
        <PredictionForm onPredictionResult={setPredictionResult} />
        <PredictionResult result={predictionResult} />
      </div>
    </div>
  );
}
