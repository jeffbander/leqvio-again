/**
 * AIGENTS Platform Integration Package
 * Drop this into any Replit app to add AIGENTS automation capabilities
 */

// ===== BACKEND INTEGRATION =====

// Express.js routes to add to your server
const setupAIGENTSRoutes = (app, storage) => {
  const multer = require('multer');
  const upload = multer();

  // Webhook endpoint for receiving AIGENTS responses
  app.post('/webhook/agents', async (req, res) => {
    const requestId = Date.now();
    console.log(`[AIGENTS-WEBHOOK-${requestId}] Received webhook from AIGENTS system`);
    console.log(`[AIGENTS-WEBHOOK-${requestId}] Payload:`, JSON.stringify(req.body, null, 2));

    try {
      const payload = req.body;
      
      // Extract chainRunId from new batch response format or legacy format
      let chainRunId = null;
      
      // New format: batchResults[0].runs[0].run_id
      if (payload.batchResults && Array.isArray(payload.batchResults) && payload.batchResults.length > 0) {
        const firstBatch = payload.batchResults[0];
        if (firstBatch.runs && Array.isArray(firstBatch.runs) && firstBatch.runs.length > 0) {
          chainRunId = firstBatch.runs[0].run_id;
          console.log(`[AIGENTS-WEBHOOK-${requestId}] Extracted chainRunId from new batch format: ${chainRunId}`);
        }
      }
      
      // Legacy format fallback
      if (!chainRunId) {
        chainRunId = payload["Chain Run ID"] || payload.chainRunId || payload.ChainRun_ID;
        if (chainRunId) {
          console.log(`[AIGENTS-WEBHOOK-${requestId}] Extracted chainRunId from legacy format: ${chainRunId}`);
        }
      }
      
      // Enhanced response data extraction - try multiple common field names
      let agentResponse = "Webhook received (no response content)";
      let agentName = "AIGENTS System";
      let email = null;
      let chainName = null;
      let startedAt = null;
      
      // Extract metadata from new batch format
      if (payload.batchResults && Array.isArray(payload.batchResults) && payload.batchResults.length > 0) {
        const firstBatch = payload.batchResults[0];
        email = firstBatch.email;
        
        if (firstBatch.runs && Array.isArray(firstBatch.runs) && firstBatch.runs.length > 0) {
          const firstRun = firstBatch.runs[0];
          chainName = firstRun.chain_name;
          startedAt = firstRun.started_at;
        }
        
        console.log(`[AIGENTS-WEBHOOK-${requestId}] Extracted metadata - email: ${email}, chainName: ${chainName}, startedAt: ${startedAt}`);
      }
      
      const responseFields = [
        'agentResponse', 'summ', 'summary', 'response', 'content', 'result', 'output',
        'Pre Pre Chart V2', 'Pre_Pre_Chart_V2', 'chainOutput', 'automationResult',
        'Chain_Output', 'Run_Output', 'Final_Output', 'Generated_Content',
        'Patient_Summary', 'Clinical_Summary', 'Analysis_Result', 'Processing_Result'
      ];
      
      // Try to find response data in any of these fields
      for (const field of responseFields) {
        if (payload[field] && payload[field].toString().trim() && 
            payload[field] !== "null" && payload[field] !== "undefined") {
          agentResponse = payload[field];
          console.log(`[AIGENTS-WEBHOOK-${requestId}] Found response data in field: ${field}`);
          break;
        }
      }
      
      // If still no response found, collect all non-empty string fields as potential responses
      if (agentResponse === "Webhook received (no response content)") {
        const potentialResponses = [];
        Object.entries(payload).forEach(([key, value]) => {
          if (typeof value === 'string' && value.trim() && value.length > 10 && 
              !key.toLowerCase().includes('id') && !key.toLowerCase().includes('date') &&
              !key.toLowerCase().includes('time') && !key.toLowerCase().includes('email')) {
            potentialResponses.push(`${key}: ${value}`);
          }
        });
        
        if (potentialResponses.length > 0) {
          agentResponse = potentialResponses.join('\n\n');
          console.log(`[AIGENTS-WEBHOOK-${requestId}] Using combined response from ${potentialResponses.length} fields`);
        }
      }
      
      // Use extracted chainName or fallback to traditional agentName fields
      if (chainName) {
        agentName = chainName;
      } else {
        agentName = payload.agentName || payload.Agent_Name || payload.agent || "AIGENTS System";
      }
      
      // Log all received fields for debugging
      console.log(`[AIGENTS-WEBHOOK-${requestId}] All received fields:`, Object.keys(payload));
      console.log(`[AIGENTS-WEBHOOK-${requestId}] Chain Run ID: ${chainRunId}`);
      console.log(`[AIGENTS-WEBHOOK-${requestId}] Agent Response Length: ${agentResponse.length} chars`);

      if (!chainRunId) {
        return res.status(400).json({ error: "Chain Run ID is required" });
      }

      // Update your database with the response
      if (storage && storage.updateAutomationLogWithAgentResponse) {
        await storage.updateAutomationLogWithAgentResponse(
          chainRunId, 
          agentResponse, 
          agentName, 
          payload
        );
      }

      // Success response for AIGENTS system
      const successResponse = {
        message: "Agent response processed successfully",
        chainRunId: chainRunId,
        status: "success",
        timestamp: new Date().toISOString(),
        receivedFields: Object.keys(payload)
      };
      
      // Add batch metadata if available
      if (email) successResponse.email = email;
      if (chainName) successResponse.chainName = chainName;
      if (startedAt) successResponse.startedAt = startedAt;
      if (payload.totalItemsProcessed) successResponse.totalItemsProcessed = payload.totalItemsProcessed;

      // Add all received fields to response for AIGENTS system
      Object.keys(payload).forEach((fieldName) => {
        const cleanFieldName = fieldName.replace(/\s+/g, '_').toLowerCase();
        successResponse[cleanFieldName] = payload[fieldName];
      });

      console.log(`[AIGENTS-WEBHOOK-${requestId}] Responding with success`);
      res.json(successResponse);

    } catch (error) {
      console.error(`[AIGENTS-WEBHOOK-${requestId}] Error:`, error);
      
      // Extract chainRunId for error response using same logic
      let errorChainRunId = null;
      if (req.body.batchResults && Array.isArray(req.body.batchResults) && req.body.batchResults.length > 0) {
        const firstBatch = req.body.batchResults[0];
        if (firstBatch.runs && Array.isArray(firstBatch.runs) && firstBatch.runs.length > 0) {
          errorChainRunId = firstBatch.runs[0].run_id;
        }
      }
      if (!errorChainRunId) {
        errorChainRunId = req.body["Chain Run ID"] || req.body.chainRunId || req.body.ChainRun_ID;
      }
      
      res.status(500).json({ 
        error: "Failed to process agent response",
        chainRunId: errorChainRunId
      });
    }
  });

  // Automation logs endpoints
  app.post('/api/automation-logs', async (req, res) => {
    try {
      if (storage && storage.createAutomationLog) {
        const log = await storage.createAutomationLog(req.body);
        res.json(log);
      } else {
        res.json({ message: "Log stored successfully" });
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to create log" });
    }
  });

  app.get('/api/automation-logs', async (req, res) => {
    try {
      if (storage && storage.getAutomationLogs) {
        const logs = await storage.getAutomationLogs();
        res.json(logs);
      } else {
        res.json([]);
      }
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch logs" });
    }
  });

  console.log('AIGENTS webhook routes configured at /webhook/agents');
};

// ===== FRONTEND INTEGRATION =====

// Automation trigger function
const triggerAIGENTSAutomation = async (params) => {
  const {
    email = "jeffrey.Bander@providerloop.com",
    chainToRun,
    sourceId,
    firstStepInput,
    startingVariables = {}
  } = params;

  const requestBody = {
    run_email: email,
    chain_to_run: chainToRun,
    human_readable_record: "external app",
    ...(sourceId && { source_id: sourceId }),
    ...(firstStepInput && { first_step_user_input: firstStepInput }),
    starting_variables: startingVariables
  };

  try {
    const response = await fetch("https://start-chain-run-943506065004.us-central1.run.app", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(requestBody)
    });

    const result = await response.text();
    
    // Extract Chain Run ID from response
    let chainRunId = '';
    try {
      const chainRunMatch = result.match(/"ChainRun_ID"\s*:\s*"([^"]+)"/);
      if (chainRunMatch) {
        chainRunId = chainRunMatch[1];
      }
    } catch (e) {
      console.log('Could not extract ChainRun_ID from response');
    }

    return {
      success: response.ok,
      chainRunId,
      response: result,
      status: response.ok ? 'success' : 'error'
    };

  } catch (error) {
    return {
      success: false,
      error: error.message,
      status: 'error'
    };
  }
};

// Generate Source ID from patient data
const generateSourceId = (firstName, lastName, dob) => {
  if (!firstName || !lastName || !dob) return '';
  
  const formattedFirstName = firstName.trim().replace(/\s+/g, '_');
  const formattedLastName = lastName.trim().replace(/\s+/g, '_');
  
  // Convert YYYY-MM-DD to MM_DD_YYYY
  const dobFormatted = dob.split('-').length === 3 
    ? `${dob.split('-')[1]}_${dob.split('-')[2]}_${dob.split('-')[0]}`
    : dob.replace(/\//g, '_');
  
  return `${formattedLastName}_${formattedFirstName}__${dobFormatted}`;
};

// ===== SIMPLE HTML FORM EXAMPLE =====
const createSimpleAIGENTSForm = () => {
  return `
    <div style="max-width: 600px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px;">
      <h2>AIGENTS Automation Trigger</h2>
      <form id="aigents-form">
        <div style="margin-bottom: 15px;">
          <label>First Name:</label>
          <input type="text" id="firstName" style="width: 100%; padding: 8px; margin-top: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label>Last Name:</label>
          <input type="text" id="lastName" style="width: 100%; padding: 8px; margin-top: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label>Date of Birth:</label>
          <input type="date" id="dob" style="width: 100%; padding: 8px; margin-top: 5px;">
        </div>
        
        <div style="margin-bottom: 15px;">
          <label>Chain to Run:</label>
          <select id="chainToRun" style="width: 100%; padding: 8px; margin-top: 5px;">
            <option value="Pre Pre chart">Pre Pre Chart</option>
            <option value="ATTACHMENT PROCESSING (LABS)">Attachment Processing (Labs)</option>
            <option value="ATTACHMENT PROCESSING (SLEEP STUDY)">Attachment Processing (Sleep Study)</option>
          </select>
        </div>
        
        <div style="margin-bottom: 15px;">
          <label>First Step Input:</label>
          <textarea id="firstStepInput" style="width: 100%; padding: 8px; margin-top: 5px; height: 100px;"></textarea>
        </div>
        
        <button type="submit" style="background: #007cba; color: white; padding: 12px 24px; border: none; border-radius: 4px; cursor: pointer;">
          Trigger Automation
        </button>
      </form>
      
      <div id="result" style="margin-top: 20px; padding: 10px; border-radius: 4px; display: none;"></div>
    </div>

    <script>
      document.getElementById('aigents-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const firstName = document.getElementById('firstName').value;
        const lastName = document.getElementById('lastName').value;
        const dob = document.getElementById('dob').value;
        const chainToRun = document.getElementById('chainToRun').value;
        const firstStepInput = document.getElementById('firstStepInput').value;
        
        // Auto-generate source ID
        const sourceId = firstName && lastName && dob ? 
          \`\${lastName.replace(/\\s+/g, '_')}_\${firstName.replace(/\\s+/g, '_')}__\${dob.split('-')[1]}_\${dob.split('-')[2]}_\${dob.split('-')[0]}\` : '';
        
        const result = await triggerAIGENTSAutomation({
          chainToRun,
          sourceId,
          firstStepInput
        });
        
        const resultDiv = document.getElementById('result');
        resultDiv.style.display = 'block';
        
        if (result.success) {
          resultDiv.style.background = '#d4edda';
          resultDiv.style.border = '1px solid #c3e6cb';
          resultDiv.style.color = '#155724';
          resultDiv.innerHTML = \`<strong>Success!</strong> Chain Run ID: \${result.chainRunId}\`;
        } else {
          resultDiv.style.background = '#f8d7da';
          resultDiv.style.border = '1px solid #f5c6cb';
          resultDiv.style.color = '#721c24';
          resultDiv.innerHTML = \`<strong>Error:</strong> \${result.error || 'Failed to trigger automation'}\`;
        }
      });
    </script>
  `;
};

// ===== EXPORT FOR NODE.JS =====
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    setupAIGENTSRoutes,
    triggerAIGENTSAutomation,
    generateSourceId,
    createSimpleAIGENTSForm
  };
}

// ===== USAGE EXAMPLES =====

/*
// Backend Express.js setup:
const { setupAIGENTSRoutes } = require('./aigents-integration-package');
setupAIGENTSRoutes(app, storage); // storage is optional

// Frontend usage:
const result = await triggerAIGENTSAutomation({
  chainToRun: "Pre Pre chart",
  sourceId: "Smith_John__01_15_1980",
  firstStepInput: "Patient has chest pain",
  email: "your-email@domain.com" // optional, defaults to jeffrey.Bander@providerloop.com
});

console.log(result.chainRunId); // Use this to track the automation

// Generate Source ID:
const sourceId = generateSourceId("John", "Smith", "1980-01-15");
// Returns: "Smith_John__01_15_1980"

// Simple HTML form:
document.body.innerHTML = createSimpleAIGENTSForm();
*/