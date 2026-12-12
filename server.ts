import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

interface AuthenticatedRequest extends express.Request {
  user?: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  };
}

async function verifyFirebaseToken(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access this endpoint.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Email verification is required before using protected services.' });
      return;
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email,
      email_verified: decoded.email_verified,
    };
    next();
  } catch (err) {
    console.error('Token verification failed:', err instanceof Error ? err.message : err);
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}

const analysisResponseSchema = {
  type: Type.OBJECT,
  properties: {
    datasetAssessment: {
      type: Type.OBJECT,
      properties: {
        domainFit: { type: Type.STRING },
        summary: { type: Type.STRING },
        keyLimitationOrCaveat: { type: Type.STRING },
      },
      required: ['domainFit', 'summary', 'keyLimitationOrCaveat'],
    },
    dataQualityFindings: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          issue: { type: Type.STRING },
          severity: { type: Type.STRING, enum: ['High', 'Medium', 'Low'] },
          affectedColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedPreprocessing: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['issue', 'severity', 'affectedColumns', 'recommendedPreprocessing', 'rationale'],
      },
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveName: { type: Type.STRING },
          category: {
            type: Type.STRING,
            enum: ['Regression', 'Classification', 'Clustering', 'Time Series', 'Anomaly Detection', 'Association', 'Descriptive'],
          },
          targetVariable: { type: Type.STRING },
          inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          feasibility: {
            type: Type.STRING,
            enum: ['Ready', 'Needs Preprocessing', 'Not Supported by Columns'],
          },
          limitationNote: { type: Type.STRING },
        },
        required: ['objectiveName', 'category', 'targetVariable', 'inputVariables', 'feasibility', 'limitationNote'],
      },
    },
    algorithmRecommendations: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          objectiveName: { type: Type.STRING },
          rank: { type: Type.INTEGER },
          algorithmName: { type: Type.STRING },
          family: { type: Type.STRING },
          selectionReason: { type: Type.STRING },
          supportingDatasetCharacteristics: { type: Type.STRING },
          targetVariable: { type: Type.STRING },
          inputVariables: { type: Type.ARRAY, items: { type: Type.STRING } },
          advantages: { type: Type.STRING },
          limitations: { type: Type.STRING },
          expectedBusinessOutcome: { type: Type.STRING },
          modelStatus: { type: Type.STRING },
        },
        required: [
          'objectiveName',
          'rank',
          'algorithmName',
          'family',
          'selectionReason',
          'supportingDatasetCharacteristics',
          'targetVariable',
          'inputVariables',
          'advantages',
          'limitations',
          'expectedBusinessOutcome',
          'modelStatus',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          relevanceReason: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          expectedInsight: { type: Type.STRING },
        },
        required: ['techniqueName', 'relevanceReason', 'applicableColumns', 'expectedInsight'],
      },
    },
    businessInsights: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          category: { type: Type.STRING },
          finding: { type: Type.STRING },
          supportedByColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          actionFor24x7High: { type: Type.STRING },
        },
        required: ['title', 'category', 'finding', 'supportedByColumns', 'actionFor24x7High'],
      },
    },
    recommendedCharts: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          chartType: {
            type: Type.STRING,
            enum: ['bar', 'line', 'pie', 'histogram', 'scatter', 'heatmap'],
          },
          title: { type: Type.STRING },
          xColumn: { type: Type.STRING },
          yColumn: { type: Type.STRING },
          rationale: { type: Type.STRING },
        },
        required: ['chartType', 'title', 'xColumn', 'yColumn', 'rationale'],
      },
    },
    executiveReport: {
      type: Type.OBJECT,
      properties: {
        overview: { type: Type.STRING },
        limitationsAndCaveats: { type: Type.STRING },
        finalRecommendations: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ['overview', 'limitationsAndCaveats', 'finalRecommendations'],
    },
  },
  required: [
    'datasetAssessment',
    'dataQualityFindings',
    'analyticalObjectives',
    'algorithmRecommendations',
    'statisticalTechniques',
    'businessInsights',
    'recommendedCharts',
    'executiveReport',
  ],
};

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: '24x7-high-api', timestamp: new Date().toISOString() });
  });

  app.post('/api/ai/analyze-dataset', verifyFirebaseToken, async (req: AuthenticatedRequest, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: 'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }

      const { profile, businessContext } = req.body ?? {};
      if (!profile || !Array.isArray(profile.columns) || profile.columns.length === 0) {
        res.status(400).json({ error: 'Invalid dataset profile. Please upload a valid CSV or Excel file with columns.' });
        return;
      }

      const systemInstruction = `You are the Chief Data Scientist and Hospitality Business Intelligence Advisor for "24×7 HIGH" ("Where Every Hour Becomes an Experience"), a luxury bar, lounge, and restaurant platform.
Your task is to analyze the provided dataset statistical profile and metadata—NEVER inventing columns, NEVER fabricating model accuracy metrics, and NEVER claiming a model has been trained or validated.
Strictly obey these rules:
1. Ground every objective, algorithm recommendation, statistical test, and insight in the ACTUAL column names, data types, missingness, distributions, outliers, and correlations in the profile.
2. If the dataset lacks a suitable supervised target variable for a goal (e.g., no churn label or revenue column), explicitly state "None — Unsupervised / Not Present" for targetVariable and explain that limitation clearly in limitationNote instead of inventing one.
3. For every analytical objective, rank at least 2–3 suitable algorithms (regression, classification, clustering, time series, anomaly detection, association rules, or other fitting methods) based on dataset size, dimensionality, linearity, skew, missingness, and variable types.
4. Set modelStatus to "Recommendation only (not yet trained or validated on split data)" on every algorithm recommendation.
5. Only generate 24×7 HIGH hospitality insights supported by the actual dataset columns and summary numbers; if the dataset is from another domain, adapt insights cleanly while explaining hospitality relevance or domain focus.
6. Respect privacy: never request or output personal emails, phones, or PII.`;

      const promptPayload = {
        business: '24x7 HIGH Bar, Lounge & Restaurant',
        focusQuestion: typeof businessContext === 'string' && businessContext.trim()
          ? businessContext.trim().slice(0, 300)
          : 'Comprehensive hospitality business intelligence, ML algorithm ranking, and data quality advisory',
        datasetProfile: profile,
      };

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: JSON.stringify(promptPayload),
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: analysisResponseSchema,
          seed: 42,
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty analysis response. Please retry.' });
        return;
      }

      const parsed = JSON.parse(rawText);
      if (
        !parsed ||
        !parsed.datasetAssessment ||
        !Array.isArray(parsed.algorithmRecommendations) ||
        !Array.isArray(parsed.analyticalObjectives)
      ) {
        res.status(502).json({ error: 'Gemini response failed structural validation. Please retry.' });
        return;
      }

      res.json({
        analysis: parsed,
        modelUsed: 'gemini-4-hydrogen',
        analyzedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('AI dataset analysis failed:', err);
      const message = err instanceof Error ? err.message : 'Unknown analysis error';
      res.status(500).json({
        error: `AI Business Intelligence analysis failed: ${message}`,
      });
    }
  });

  app.post('/api/pos/gateway-intent', verifyFirebaseToken, (req: AuthenticatedRequest, res) => {
    const { amount, orderNumber, method } = req.body ?? {};
    if (typeof amount !== 'number' || amount <= 0 || typeof orderNumber !== 'string') {
      res.status(400).json({ error: 'Valid positive amount and orderNumber are required.' });
      return;
    }
    const referenceId = `TXN-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    res.json({
      authorized: true,
      gatewayReference: referenceId,
      method: method || 'Online Gateway',
      amount,
      orderNumber,
      processedAt: new Date().toISOString(),
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`24x7 HIGH server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start 24x7 HIGH server:', err);
  process.exit(1);
});
