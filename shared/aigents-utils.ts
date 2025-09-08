// Helper function to parse AIGENTS response into structured data
export const parseAigentsResponse = (response: string) => {
  if (!response || response === 'No response content' || response === 'Webhook received (no response content)') {
    return null;
  }

  try {
    const lines = response.split('\n');
    let approvalLikelihood = '';
    let criteriaItems: Array<{text: string, status: 'passed' | 'failed' | 'unknown'}> = [];
    let documentationGaps: string[] = [];
    let recommendations: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Extract approval likelihood (handle numbered format)
      if (line.includes('APPROVAL LIKELIHOOD:')) {
        // Handle both "APPROVAL LIKELIHOOD:" and "1. APPROVAL LIKELIHOOD:" formats
        let cleanLine = line.replace(/^\d+\.\s*/, ''); // Remove number prefix if present
        approvalLikelihood = cleanLine.replace('APPROVAL LIKELIHOOD:', '').trim();
      }
      
      // Extract criteria assessment (handle numbered format)
      if (line.includes('CRITERIA ASSESSMENT')) {
        for (let j = i + 1; j < lines.length; j++) {
          const nextLine = lines[j].trim();
          // Stop when we hit another numbered section or specific keywords
          if (nextLine.match(/^\d+\.\s*(DOCUMENTATION GAPS|RECOMMENDATIONS|ALTERNATIVE STRATEGIES)/i) || 
              nextLine.includes('DOCUMENTATION GAPS')) {
            break;
          }
          
          const criteriaLine = nextLine;
          if (criteriaLine.includes('✓')) {
            criteriaItems.push({
              text: criteriaLine.replace('✓', '').replace('•', '').trim(),
              status: 'passed'
            });
          } else if (criteriaLine.includes('✗')) {
            criteriaItems.push({
              text: criteriaLine.replace('✗', '').replace('•', '').trim(),
              status: 'failed'
            });
          }
        }
      }
      
      // Extract documentation gaps (handle numbered format)
      if (line.includes('DOCUMENTATION GAPS:')) {
        for (let j = i + 1; j < lines.length; j++) {
          const nextLine = lines[j].trim();
          // Stop when we hit another numbered section
          if (nextLine.match(/^\d+\.\s*(RECOMMENDATIONS|ALTERNATIVE STRATEGIES)/i) || 
              nextLine.includes('RECOMMENDATIONS')) {
            break;
          }
          
          const gapLine = nextLine;
          if (gapLine.startsWith('•') || gapLine.startsWith('–') || gapLine.startsWith('-')) {
            documentationGaps.push(gapLine.replace(/^[•–-]\s*/, '').trim());
          }
        }
      }
      
      // Extract recommendations (handle numbered format)
      if (line.includes('RECOMMENDATIONS:')) {
        for (let j = i + 1; j < lines.length; j++) {
          const nextLine = lines[j].trim();
          // Stop when we hit another numbered section
          if (nextLine.match(/^\d+\.\s*(ALTERNATIVE STRATEGIES|TIMELINE|APPEAL)/i) || 
              nextLine.includes('ALTERNATIVE STRATEGIES')) {
            break;
          }
          
          const recLine = nextLine;
          if (recLine.startsWith('•') || recLine.startsWith('–') || recLine.startsWith('-') || 
              recLine.match(/^\d+\./)) {
            let cleanRec = recLine.replace(/^[•–-]\s*/, '').replace(/^\d+\.\s*/, '').trim();
            if (cleanRec) {
              recommendations.push(cleanRec);
            }
          }
        }
      }
    }

    return {
      approvalLikelihood,
      criteriaItems,
      documentationGaps,
      recommendations
    };
  } catch (error) {
    console.error('Error parsing AIGENTS response:', error);
    return null;
  }
};

// Type definition for the parsed response
export type ParsedAigentsResponse = {
  approvalLikelihood: string;
  criteriaItems: Array<{text: string, status: 'passed' | 'failed' | 'unknown'}>;
  documentationGaps: string[];
  recommendations: string[];
} | null;