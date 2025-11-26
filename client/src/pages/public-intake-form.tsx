import { useState, useRef, useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { FileText, Loader2, Pen, CheckCircle, Camera, Clipboard, AlertCircle } from 'lucide-react'
import { DragDropFileUpload } from '@/components/DragDropFileUpload'
import { useRoute } from 'wouter'
import type { Provider, PracticeLocation } from '@shared/schema'

const PRIMARY_DIAGNOSIS_CODES = [
  { code: 'E78.00', description: 'Hypercholesterolemia - Pure hypercholesterolemia, unspecified' },
  { code: 'E78.2', description: 'Hypercholesterolemia - Mixed hyperlipidemia' },
  { code: 'E78.49', description: 'Hypercholesterolemia - Other hyperlipidemia' },
  { code: 'E78.5', description: 'Hypercholesterolemia - Hyperlipidemia, unspecified' },
  { code: 'E78.011', description: 'Familial hypercholesterolemia - Heterozygous' },
  { code: 'E78.019', description: 'Familial hypercholesterolemia - Unspecified' },
  { code: 'I25.10', description: 'ASCVD/CAD - Atherosclerotic heart disease of native coronary artery' }
]

const SECONDARY_DIAGNOSIS_CODES = [
  { code: 'I20.0-I25.9', description: 'Ischemic heart disease (includes angina, MI history, coronary artery disease)' },
  { code: 'I63.9', description: 'Cerebral infarction, unspecified (stroke history)' },
  { code: 'I70.2-I70.9', description: 'Atherosclerosis (e.g., of coronary, carotid, peripheral arteries)' },
  { code: 'Z95.1', description: 'Presence of aortocoronary bypass graft' },
  { code: 'Z95.5', description: 'Presence of coronary angioplasty implant and graft' },
  { code: 'Z86.79', description: 'Personal history of other diseases of the circulatory system (e.g. prior stroke or MI)' },
  { code: 'T46.6X5A', description: 'Adverse effect of antihyperlipidemic drugs (e.g., statins), initial encounter' },
  { code: 'Z91.89', description: 'Other specified personal risk factors, not elsewhere classified (can support statin intolerance)' },
  { code: 'Z79.899', description: 'Other long-term (current) drug therapy (if on ezetimibe or other non-statin therapy)' }
]

export default function PublicIntakeForm() {
  const { toast } = useToast()
  const [, params] = useRoute("/intake/:orgSlug")
  const orgSlug = params?.orgSlug || ''
  
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [isDrawing, setIsDrawing] = useState(false)
  const [hasSignature, setHasSignature] = useState(false)
  const [submissionState, setSubmissionState] = useState<'loading' | 'form' | 'success' | 'error'>('loading')
  const [createdPatient, setCreatedPatient] = useState<any>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [otherDiagnosis, setOtherDiagnosis] = useState('')
  
  const [showTextExtractor, setShowTextExtractor] = useState(false)
  const [epicText, setEpicText] = useState('')
  const [extractedData, setExtractedData] = useState<any>(null)
  
  const [showClinicalNote, setShowClinicalNote] = useState(false)
  const [clinicalNotes, setClinicalNotes] = useState('')

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    orderingMD: '',
    providerId: null as number | null,
    practiceLocationId: null as number | null,
    prescriberNpi: '',
    prescriberTaxId: '',
    practiceName: '',
    practiceAddress: '',
    diagnosis: [] as string[],
    phone: '',
    cellPhone: '',
    email: '',
    secondaryEmail: '',
    address: '',
    mrn: '',
    campus: 'Mount Sinai West',
    primaryInsurance: '',
    primaryPlan: '',
    primaryInsuranceNumber: '',
    primaryGroupId: '',
    secondaryInsurance: '',
    secondaryPlan: '',
    secondaryInsuranceNumber: '',
    secondaryGroupId: '',
    recipientEmail: '',
    copayProgram: false,
    ongoingSupport: false,
    honeypot: '', // Hidden field for spam protection
  })

  // Fetch organization info by slug (public endpoint)
  const { data: orgInfo, isLoading: orgLoading, error: orgError } = useQuery<{
    organization: any,
    providers: Provider[],
    practiceLocations: PracticeLocation[]
  }>({
    queryKey: ['/api/intake', orgSlug, 'info'],
    queryFn: async () => {
      const res = await fetch(`/api/intake/${orgSlug}/info`)
      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || 'Organization not found')
      }
      return res.json()
    },
    enabled: !!orgSlug,
    retry: false
  })

  useEffect(() => {
    if (orgLoading) {
      setSubmissionState('loading')
    } else if (orgError) {
      setSubmissionState('error')
      setErrorMessage(orgError instanceof Error ? orgError.message : 'Organization not found')
    } else if (orgInfo) {
      setSubmissionState('form')
    }
  }, [orgLoading, orgError, orgInfo])

  const createPatientMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await fetch(`/api/intake/${orgSlug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
      if (!res.ok) {
        const errorData = await res.json()
        throw new Error(errorData.error || 'Submission failed')
      }
      return res.json()
    },
    onSuccess: (patient) => {
      setCreatedPatient(patient)
      setSubmissionState('success')
      toast({
        title: "Success",
        description: "Your information has been submitted successfully!"
      })
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit form",
        variant: "destructive"
      })
    }
  })

  const uploadDocumentMutation = useMutation({
    mutationFn: async ({ file, documentType }: { file: File; documentType: string }) => {
      if (!createdPatient?.id) {
        throw new Error('No patient record found.')
      }
      
      const formDataUpload = new FormData()
      formDataUpload.append('document', file)
      formDataUpload.append('documentType', documentType)
      
      const response = await fetch(`/api/intake/${orgSlug}/documents/${createdPatient.id}`, {
        method: 'POST',
        body: formDataUpload
      })
      
      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`Upload failed: ${errorText}`)
      }
      return response.json()
    },
    onSuccess: (data) => {
      if (data?.extractedData && data?.updatedFields) {
        toast({
          title: "Document uploaded and data extracted!",
          description: "The document has been uploaded and information has been automatically updated."
        })
      } else {
        toast({
          title: "Document uploaded successfully!",
          description: "The document has been added to your record."
        })
      }
    },
    onError: (error) => {
      toast({
        title: "Upload failed",
        description: error instanceof Error ? error.message : "Failed to upload document. Please try again.",
        variant: "destructive"
      })
    }
  })

  const extractTextMutation = useMutation({
    mutationFn: async (text: string) => {
      const response = await fetch(`/api/intake/${orgSlug}/extract-text/${createdPatient?.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ epicText: text })
      })
      if (!response.ok) throw new Error('Extraction failed')
      return response.json()
    },
    onSuccess: (data) => {
      setExtractedData(data.extractedData)
      if (data.updatedFields && Object.keys(data.updatedFields).length > 0) {
        toast({
          title: "Insurance information extracted and applied!",
          description: "Your insurance details have been automatically updated."
        })
      } else {
        toast({
          title: "Insurance information extracted!",
          description: "Review the extracted data below."
        })
      }
    },
    onError: () => {
      toast({
        title: "Extraction failed",
        description: "Unable to extract insurance information from the text.",
        variant: "destructive"
      })
    }
  })

  const addClinicalNoteMutation = useMutation({
    mutationFn: async (notes: string) => {
      const response = await fetch(`/api/intake/${orgSlug}/clinical-notes/${createdPatient?.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes })
      })
      if (!response.ok) throw new Error('Failed to save clinical note')
      return response.json()
    },
    onSuccess: () => {
      toast({
        title: "Clinical note added",
        description: "Your clinical notes have been saved."
      })
      setClinicalNotes('')
      setShowClinicalNote(false)
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save clinical note",
        variant: "destructive"
      })
    }
  })

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData(prev => ({ ...prev, [name]: value }))
  }

  const handleDiagnosisChange = (code: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      diagnosis: checked 
        ? [...prev.diagnosis, code]
        : prev.diagnosis.filter(d => d !== code)
    }))
  }

  const handleProviderChange = (providerId: string) => {
    const provider = orgInfo?.providers?.find(p => p.id === parseInt(providerId))
    if (provider) {
      setFormData(prev => ({
        ...prev,
        providerId: provider.id,
        orderingMD: provider.name,
        prescriberNpi: provider.npi || '',
        prescriberTaxId: provider.taxId || '',
      }))
    }
  }

  const handlePracticeLocationChange = (practiceLocationId: string) => {
    const location = orgInfo?.practiceLocations?.find(l => l.id === parseInt(practiceLocationId))
    if (location) {
      const address = [
        location.street,
        location.suite ? `Suite ${location.suite}` : '',
        `${location.city}, ${location.state} ${location.zipCode}`
      ].filter(Boolean).join(', ')
      
      setFormData(prev => ({
        ...prev,
        practiceLocationId: location.id,
        practiceName: location.practiceName,
        practiceAddress: address,
      }))
    }
  }

  const getCoordinates = (e: any, canvas: HTMLCanvasElement) => {
    const rect = canvas.getBoundingClientRect()
    if (e.touches && e.touches[0]) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      }
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      }
    }
  }

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault()
    setIsDrawing(true)
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const coords = getCoordinates(e, canvas)
    ctx.beginPath()
    ctx.moveTo(coords.x, coords.y)
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.globalCompositeOperation = 'source-over'
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    e.preventDefault()
    
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    const coords = getCoordinates(e, canvas)
    ctx.lineTo(coords.x, coords.y)
    ctx.stroke()
    setHasSignature(true)
  }

  const stopDrawing = (e?: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (e) e.preventDefault()
    setIsDrawing(false)
  }

  const clearSignature = () => {
    const canvas = canvasRef.current
    if (!canvas) return
    
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    setHasSignature(false)
  }

  const handlePasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setEpicText(text)
    } catch {
      toast({
        title: "Clipboard access denied",
        description: "Please paste the text manually using Ctrl+V or Cmd+V",
        variant: "destructive"
      })
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Honeypot check - if filled, it's a bot
    if (formData.honeypot) {
      // Silently fail for bots
      setSubmissionState('success')
      return
    }
    
    const errors: string[] = []
    
    if (!formData.firstName.trim()) errors.push("First Name")
    if (!formData.lastName.trim()) errors.push("Last Name")
    if (!formData.dateOfBirth.trim()) errors.push("Date of Birth")
    if (!formData.orderingMD.trim()) errors.push("Ordering MD")
    if (!formData.cellPhone.trim()) errors.push("Cell Phone")
    if (formData.diagnosis.length === 0) errors.push("Diagnosis (select at least one)")
    if (!formData.recipientEmail.trim()) errors.push("Email to send PDF")
    if (!hasSignature) errors.push("Patient signature")
    
    if (errors.length > 0) {
      toast({
        title: "Required Fields Missing",
        description: `Please complete the following: ${errors.join(", ")}`,
        variant: "destructive"
      })
      return
    }

    const canvas = canvasRef.current
    if (!canvas) return
    
    const signatureData = canvas.toDataURL()
    
    createPatientMutation.mutate({
      ...formData,
      diagnosis: formData.diagnosis.join(', '),
      signatureData,
      leqvioCopayProgram: formData.copayProgram
    })
  }

  // Loading state
  if (submissionState === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-blue-600" />
          <p className="text-gray-600">Loading form...</p>
        </div>
      </div>
    )
  }

  // Error state
  if (submissionState === 'error') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-gray-900 mb-2">Form Not Available</h2>
            <p className="text-gray-600">{errorMessage || 'This intake form is not available.'}</p>
          </CardContent>
        </Card>
      </div>
    )
  }

  // Success state - show document upload options (no patient detail redirect)
  if (submissionState === 'success') {
    return (
      <div className="min-h-screen bg-gray-50 py-12">
        <div className="max-w-2xl mx-auto px-4">
          <Card>
            <CardHeader className="text-center">
              <div className="mx-auto w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-gray-900">Thank You!</CardTitle>
              <CardDescription>
                Your information has been submitted successfully. {orgInfo?.organization?.name} will be in touch with you soon.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-center">
                <p className="text-sm text-gray-600 mb-4">
                  Would you like to upload additional documents to help expedite your enrollment?
                </p>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      <div className="text-center">
                        <Clipboard className="h-8 w-8 mx-auto mb-2 text-indigo-600" />
                        <h3 className="font-medium mb-2">Insurance Copy and Paste</h3>
                        <p className="text-sm text-gray-600">Paste insurance information from your records</p>
                      </div>
                      <Button
                        onClick={() => setShowTextExtractor(true)}
                        variant="outline"
                        className="w-full"
                        data-testid="button-text-extractor"
                      >
                        <Clipboard className="h-4 w-4 mr-2" />
                        Open Text Extractor
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      <div className="text-center">
                        <Camera className="h-8 w-8 mx-auto mb-2 text-green-600" />
                        <h3 className="font-medium mb-2">Insurance Card Photo</h3>
                        <p className="text-sm text-gray-600">Upload a photo of your insurance card</p>
                      </div>
                      {uploadDocumentMutation.isPending ? (
                        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                          <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-gray-400" />
                          <p className="text-sm text-gray-600">Uploading...</p>
                        </div>
                      ) : (
                        <DragDropFileUpload
                          onFileSelect={(file) => {
                            uploadDocumentMutation.mutate({ file, documentType: 'insurance_card' });
                          }}
                          accept="image/*"
                          maxSizeMB={10}
                          placeholder="Drag and drop image"
                          className="[&>div:last-child]:p-2"
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="p-4">
                    <div className="space-y-4">
                      <div className="text-center">
                        <FileText className="h-8 w-8 mx-auto mb-2 text-purple-600" />
                        <h3 className="font-medium mb-2">Additional Notes</h3>
                        <p className="text-sm text-gray-600">Add any additional information for your provider</p>
                      </div>
                      <Button
                        onClick={() => setShowClinicalNote(true)}
                        variant="outline"
                        className="w-full"
                        data-testid="button-add-notes"
                      >
                        <FileText className="h-4 w-4 mr-2" />
                        Add Notes
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
              
              <div className="text-center pt-4">
                <p className="text-sm text-gray-500">
                  You can close this page when you're done. Your information has been saved.
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Text Extractor Dialog */}
          <Dialog open={showTextExtractor} onOpenChange={setShowTextExtractor}>
            <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Insurance Text Extractor
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="epic-text">Insurance Information</Label>
                  <Textarea
                    id="epic-text"
                    placeholder="Paste your insurance information here (Coverage, Member ID, Group Number, etc.)"
                    value={epicText}
                    onChange={(e) => setEpicText(e.target.value)}
                    className="min-h-[120px] mt-1"
                    disabled={extractTextMutation.isPending}
                    data-testid="textarea-insurance-text"
                  />
                </div>

                <div className="flex gap-2">
                  <Button 
                    onClick={handlePasteFromClipboard}
                    variant="outline"
                    disabled={extractTextMutation.isPending}
                    className="flex items-center gap-2"
                  >
                    <Clipboard className="h-4 w-4" />
                    Paste from Clipboard
                  </Button>
                  <Button 
                    onClick={() => {
                      if (epicText.trim()) {
                        extractTextMutation.mutate(epicText)
                      }
                    }}
                    disabled={!epicText.trim() || extractTextMutation.isPending}
                    data-testid="button-extract"
                  >
                    {extractTextMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Extracting...
                      </>
                    ) : (
                      'Extract Information'
                    )}
                  </Button>
                </div>

                {extractedData && (
                  <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
                    <h4 className="font-medium text-green-800 mb-2">Extracted Insurance Data:</h4>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p><span className="font-medium">Primary Insurance:</span> {extractedData.primaryInsurance || 'Not found'}</p>
                        <p><span className="font-medium">Member ID:</span> {extractedData.primaryMemberId || 'Not found'}</p>
                        <p><span className="font-medium">Group Number:</span> {extractedData.primaryGroupNumber || 'Not found'}</p>
                      </div>
                      <div>
                        <p><span className="font-medium">Secondary Insurance:</span> {extractedData.secondaryInsurance || 'Not found'}</p>
                        <p><span className="font-medium">Secondary Member ID:</span> {extractedData.secondaryMemberId || 'Not found'}</p>
                        <p><span className="font-medium">Secondary Group:</span> {extractedData.secondaryGroupNumber || 'Not found'}</p>
                      </div>
                    </div>
                    <p className="text-sm text-green-700 mt-2">
                      ✓ This information has been saved to your record
                    </p>
                  </div>
                )}
              </div>
            </DialogContent>
          </Dialog>

          {/* Clinical Note Dialog */}
          <Dialog open={showClinicalNote} onOpenChange={setShowClinicalNote}>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Add Additional Notes
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="clinical-notes">Your Notes</Label>
                  <Textarea
                    id="clinical-notes"
                    placeholder="Enter any additional information you'd like to share with your healthcare provider..."
                    value={clinicalNotes}
                    onChange={(e) => setClinicalNotes(e.target.value)}
                    className="min-h-[200px] mt-1"
                    disabled={addClinicalNoteMutation.isPending}
                    data-testid="textarea-clinical-notes"
                  />
                </div>

                <div className="flex gap-2 justify-end">
                  <Button 
                    variant="outline" 
                    onClick={() => setShowClinicalNote(false)}
                    disabled={addClinicalNoteMutation.isPending}
                  >
                    Cancel
                  </Button>
                  <Button 
                    onClick={() => {
                      if (clinicalNotes.trim()) {
                        addClinicalNoteMutation.mutate(clinicalNotes)
                      }
                    }}
                    disabled={!clinicalNotes.trim() || addClinicalNoteMutation.isPending}
                    data-testid="button-save-notes"
                  >
                    {addClinicalNoteMutation.isPending ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Save Notes'
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>
    )
  }

  // Form state
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            {orgInfo?.organization?.name || 'Patient Registration'}
          </h1>
          <p className="text-gray-600">LEQVIO Patient Enrollment Form</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Honeypot field - hidden from users */}
          <input
            type="text"
            name="honeypot"
            value={formData.honeypot}
            onChange={handleInputChange}
            style={{ display: 'none' }}
            tabIndex={-1}
            autoComplete="off"
          />

          <Card>
            <CardHeader>
              <CardTitle>Patient Information</CardTitle>
              <CardDescription>Basic patient demographics</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input
                    id="firstName"
                    name="firstName"
                    value={formData.firstName}
                    onChange={handleInputChange}
                    required
                    className={!formData.firstName.trim() ? 'border-red-300 focus:border-red-500' : ''}
                    data-testid="input-firstName"
                  />
                  {!formData.firstName.trim() && (
                    <p className="text-sm text-red-600 mt-1">First name is required</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input
                    id="lastName"
                    name="lastName"
                    value={formData.lastName}
                    onChange={handleInputChange}
                    required
                    className={!formData.lastName.trim() ? 'border-red-300 focus:border-red-500' : ''}
                    data-testid="input-lastName"
                  />
                  {!formData.lastName.trim() && (
                    <p className="text-sm text-red-600 mt-1">Last name is required</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="dateOfBirth">Date of Birth *</Label>
                  <Input
                    id="dateOfBirth"
                    name="dateOfBirth"
                    type="date"
                    value={formData.dateOfBirth}
                    onChange={handleInputChange}
                    required
                    className={!formData.dateOfBirth.trim() ? 'border-red-300 focus:border-red-500' : ''}
                    data-testid="input-dateOfBirth"
                  />
                  {!formData.dateOfBirth.trim() && (
                    <p className="text-sm text-red-600 mt-1">Date of birth is required</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="phone">Home Phone</Label>
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={formData.phone}
                    onChange={handleInputChange}
                    data-testid="input-phone"
                  />
                </div>
                <div>
                  <Label htmlFor="cellPhone">Cell Phone *</Label>
                  <Input
                    id="cellPhone"
                    name="cellPhone"
                    type="tel"
                    value={formData.cellPhone}
                    onChange={handleInputChange}
                    required
                    className={!formData.cellPhone.trim() ? 'border-red-300 focus:border-red-500' : ''}
                    data-testid="input-cellPhone"
                  />
                  {!formData.cellPhone.trim() && (
                    <p className="text-sm text-red-600 mt-1">Cell phone is required</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="email">Email (Optional)</Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    data-testid="input-email"
                  />
                </div>
                <div>
                  <Label htmlFor="mrn">MRN (Medical Record Number)</Label>
                  <Input
                    id="mrn"
                    name="mrn"
                    value={formData.mrn}
                    onChange={handleInputChange}
                    placeholder="Optional"
                    data-testid="input-mrn"
                  />
                </div>
                <div>
                  <Label htmlFor="campus">Hospital Campus</Label>
                  <select
                    id="campus"
                    name="campus"
                    value={formData.campus}
                    onChange={(e) => setFormData(prev => ({ ...prev, campus: e.target.value }))}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    data-testid="select-campus"
                  >
                    <option value="Mount Sinai West">Mount Sinai West</option>
                    <option value="Mount Sinai East">Mount Sinai East</option>
                    <option value="Mount Sinai Morningside">Mount Sinai Morningside</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    data-testid="input-address"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Provider Information</CardTitle>
              <CardDescription>Select your healthcare provider</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="provider">Select Provider *</Label>
                  <Select onValueChange={handleProviderChange}>
                    <SelectTrigger data-testid="select-provider">
                      <SelectValue placeholder="Select a provider" />
                    </SelectTrigger>
                    <SelectContent>
                      {orgInfo?.providers?.map((provider) => (
                        <SelectItem key={provider.id} value={provider.id.toString()}>
                          {provider.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="location">Select Location</Label>
                  <Select onValueChange={handlePracticeLocationChange}>
                    <SelectTrigger data-testid="select-location">
                      <SelectValue placeholder="Select a location" />
                    </SelectTrigger>
                    <SelectContent>
                      {orgInfo?.practiceLocations?.map((location) => (
                        <SelectItem key={location.id} value={location.id.toString()}>
                          {location.practiceName} - {location.city}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                {formData.orderingMD && (
                  <div className="md:col-span-2">
                    <Label>Selected Provider</Label>
                    <p className="text-sm text-gray-600 mt-1">{formData.orderingMD}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Diagnosis Information</CardTitle>
              <CardDescription>Select applicable diagnosis codes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <Label className="text-base font-semibold">Primary Diagnosis *</Label>
                <div className="mt-2 space-y-2">
                  {PRIMARY_DIAGNOSIS_CODES.map((item) => (
                    <div key={item.code} className="flex items-start space-x-2">
                      <Checkbox
                        id={`primary-${item.code}`}
                        checked={formData.diagnosis.includes(item.code)}
                        onCheckedChange={(checked) => handleDiagnosisChange(item.code, checked as boolean)}
                        data-testid={`checkbox-diagnosis-${item.code}`}
                      />
                      <label htmlFor={`primary-${item.code}`} className="text-sm leading-tight">
                        <span className="font-medium">{item.code}</span> - {item.description}
                      </label>
                    </div>
                  ))}
                  <div className="flex items-center space-x-2 mt-2">
                    <Label htmlFor="otherDiagnosis" className="text-sm font-medium whitespace-nowrap">Other:</Label>
                    <Input
                      id="otherDiagnosis"
                      value={otherDiagnosis}
                      onChange={(e) => setOtherDiagnosis(e.target.value)}
                      placeholder="Enter ICD-10 code"
                      className="flex-1 h-8"
                      data-testid="input-otherDiagnosis"
                      onBlur={() => {
                        if (otherDiagnosis.trim() && !formData.diagnosis.includes(otherDiagnosis.trim())) {
                          setFormData(prev => ({
                            ...prev,
                            diagnosis: [...prev.diagnosis, otherDiagnosis.trim()]
                          }))
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          if (otherDiagnosis.trim() && !formData.diagnosis.includes(otherDiagnosis.trim())) {
                            setFormData(prev => ({
                              ...prev,
                              diagnosis: [...prev.diagnosis, otherDiagnosis.trim()]
                            }))
                          }
                        }
                      }}
                    />
                  </div>
                  {otherDiagnosis.trim() && formData.diagnosis.includes(otherDiagnosis.trim()) && (
                    <p className="text-xs text-green-600 ml-12">Added to diagnosis list</p>
                  )}
                </div>
              </div>
              <div>
                <Label className="text-base font-semibold">Secondary Diagnosis (Optional)</Label>
                <div className="mt-2 space-y-2">
                  {SECONDARY_DIAGNOSIS_CODES.map((item) => (
                    <div key={item.code} className="flex items-start space-x-2">
                      <Checkbox
                        id={`secondary-${item.code}`}
                        checked={formData.diagnosis.includes(item.code)}
                        onCheckedChange={(checked) => handleDiagnosisChange(item.code, checked as boolean)}
                        data-testid={`checkbox-diagnosis-${item.code}`}
                      />
                      <label htmlFor={`secondary-${item.code}`} className="text-sm leading-tight">
                        <span className="font-medium">{item.code}</span> - {item.description}
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Insurance Information</CardTitle>
              <CardDescription>Provide your insurance details (optional - can be added later)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="primaryInsurance">Primary Insurance</Label>
                  <Input
                    id="primaryInsurance"
                    name="primaryInsurance"
                    value={formData.primaryInsurance}
                    onChange={handleInputChange}
                    data-testid="input-primaryInsurance"
                  />
                </div>
                <div>
                  <Label htmlFor="primaryInsuranceNumber">Member ID</Label>
                  <Input
                    id="primaryInsuranceNumber"
                    name="primaryInsuranceNumber"
                    value={formData.primaryInsuranceNumber}
                    onChange={handleInputChange}
                    data-testid="input-primaryInsuranceNumber"
                  />
                </div>
                <div>
                  <Label htmlFor="primaryGroupId">Group Number</Label>
                  <Input
                    id="primaryGroupId"
                    name="primaryGroupId"
                    value={formData.primaryGroupId}
                    onChange={handleInputChange}
                    data-testid="input-primaryGroupId"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Patient Consent & E-Signature</CardTitle>
              <CardDescription>Please read and sign below</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm leading-relaxed">
                  Your doctor has initiated enrollment into Novartis Pharmaceuticals Patient Support Services for your newly prescribed medication. In order to provide services on your behalf such as confirming your coverage for the medication and assessing any financial assistance you may be eligible for; we will need you to complete the below authorization. This allows us to utilize your health information (called "Protected Health Information" or "PHI") and share it with your health plan and/or pharmacy that will receive your doctor's prescription. This authorization will allow your healthcare providers, health plans and health insurers that maintain PHI about you to disclose your PHI to Novartis Pharmaceuticals Corporation so that the Service Center may provide services to you or on your behalf.
                </p>
              </div>
              
              {/* Patient Signature */}
              <div className="space-y-3">
                <h4 className="font-medium text-gray-900">Patient Signature</h4>
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                  <canvas
                    ref={canvasRef}
                    width={600}
                    height={150}
                    className="border border-gray-400 w-full cursor-crosshair touch-none"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                    onTouchStart={startDrawing}
                    onTouchMove={draw}
                    onTouchEnd={stopDrawing}
                    style={{ touchAction: 'none' }}
                    data-testid="canvas-signature"
                  />
                  <div className="mt-2 flex justify-between">
                    <p className="text-sm text-gray-500">Patient signature required</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={clearSignature}
                      data-testid="button-clear-signature"
                    >
                      Clear
                    </Button>
                  </div>
                  {!hasSignature && (
                    <p className="text-sm text-red-600 mt-1">Patient signature is required</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="recipientEmail">Send PDF to Email *</Label>
                  <Input
                    id="recipientEmail"
                    name="recipientEmail"
                    type="email"
                    value={formData.recipientEmail}
                    onChange={handleInputChange}
                    placeholder="recipient@example.com"
                    required
                    className={!formData.recipientEmail.trim() ? 'border-red-300 focus:border-red-500' : ''}
                    data-testid="input-recipientEmail"
                  />
                  {!formData.recipientEmail.trim() && (
                    <p className="text-sm text-red-600 mt-1">Email address is required</p>
                  )}
                </div>
                <div>
                  <Label htmlFor="secondaryEmail">Secondary Email (Optional)</Label>
                  <Input
                    id="secondaryEmail"
                    name="secondaryEmail"
                    type="email"
                    value={formData.secondaryEmail}
                    onChange={handleInputChange}
                    placeholder="backup@example.com"
                    data-testid="input-secondaryEmail"
                  />
                </div>
              </div>
              <p className="text-sm text-gray-500">
                The signed form will be sent to both email addresses if a secondary email is provided
              </p>

              <div className="space-y-4 mt-6">
                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="copayProgram"
                    checked={formData.copayProgram}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, copayProgram: checked as boolean }))}
                    data-testid="checkbox-copayProgram"
                  />
                  <div className="grid gap-1.5 leading-none">
                    <label
                      htmlFor="copayProgram"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      LEQVIO Co-pay Program
                    </label>
                    <p className="text-xs text-muted-foreground">
                      I have read and agree to the Co-pay Program Terms & Conditions on page
                    </p>
                  </div>
                </div>

                <div className="flex items-start space-x-2">
                  <Checkbox
                    id="ongoingSupport"
                    checked={formData.ongoingSupport}
                    onCheckedChange={(checked) => setFormData(prev => ({ ...prev, ongoingSupport: checked as boolean }))}
                    data-testid="checkbox-ongoingSupport"
                  />
                  <div className="grid gap-1.5 leading-none">
                    <label
                      htmlFor="ongoingSupport"
                      className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                    >
                      Ongoing Support from the LEQVIO Care Program
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Enroll in dedicated phone support from the LEQVIO Care Program—an optional program to help
                      me stay on track with my treatment plan, and receive medication reminders, healthy living tips, and
                      tools. By checking the box, I agree to receive calls and texts at the phone number provided.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-center">
            <Button 
              type="submit" 
              size="lg" 
              disabled={createPatientMutation.isPending}
              className="w-full md:w-auto px-12"
              data-testid="button-submit"
            >
              {createPatientMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                'Submit Enrollment'
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
