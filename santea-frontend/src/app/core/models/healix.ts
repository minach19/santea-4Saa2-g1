export interface HealixSymptomsResponse {
  count: number;
  symptoms: string[];
}

export interface HealixDiseasePrediction {
  disease?: string;
  probability?: number | null;
  risk_level?: string;
  confidence?: number | null;
}

export interface HealixPredictionResult {
  status?: string;
  prediction?: HealixDiseasePrediction | null;
  expert_contributions?: Record<string, number>;
  explanations?: string[];
  timestamp?: string;
}

export interface HealixPredictionHistory {
  id: number;
  symptoms: string[];
  result: HealixPredictionResult;
  createdAt: string;
}
