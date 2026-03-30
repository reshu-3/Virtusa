import { useState, useRef } from "react";
import { X, Loader2, Zap, Upload, FileText, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";
import backend from "~backend/client";

const SCENARIOS = [
  {
    label: "Appendectomy + Comorbidities",
    patient: { name: "John Martinez", id: "PT-2024-001" },
    noteType: "surgical_note" as const,
    content:
      "Patient is a 58-year-old male with a history of Type 2 diabetes mellitus (HbA1c 8.9%) and hypertension presenting with acute appendicitis. Patient underwent laparoscopic appendectomy without complications. Intraoperative findings revealed perforated appendix with localized peritonitis. Post-operative course complicated by elevated blood glucose levels requiring insulin drip. Patient was started on broad-spectrum antibiotics (piperacillin-tazobactam) for peritonitis coverage. Blood cultures obtained. Patient stabilized and discharged on post-operative day 4.",
    dx: "K37",
    cpt: "44950",
    desc: "Laparoscopic appendectomy for acute appendicitis",
  },
  {
    label: "Diabetic Patient (Upcoding)",
    patient: { name: "Sarah Chen", id: "PT-2024-002" },
    noteType: "discharge_summary" as const,
    content:
      "72-year-old female admitted for management of Type 2 diabetes mellitus, well-controlled on oral medications. HbA1c 6.8%. No acute complications noted. Patient educated on diet and medication adherence. Blood pressure within normal limits. No signs of diabetic neuropathy or retinopathy on exam. Discharged home in stable condition with follow-up in 3 months.",
    dx: "E11.65",
    cpt: "99223",
    desc: "Inpatient management of uncontrolled Type 2 diabetes with hyperglycemia",
  },
  {
    label: "COPD Exacerbation",
    patient: { name: "Robert Thompson", id: "PT-2024-003" },
    noteType: "discharge_summary" as const,
    content:
      "65-year-old male with severe COPD (FEV1 38% predicted) presenting with acute exacerbation. Patient required supplemental oxygen at 4L/min via nasal cannula. Treated with systemic corticosteroids (methylprednisolone IV) and bronchodilators (albuterol nebulization). Chest X-ray showed hyperinflation consistent with COPD, no acute infiltrates. Sputum culture grew Haemophilus influenzae. Antibiotic therapy initiated. Patient improved with treatment and was discharged on day 5 with home oxygen.",
    dx: "J44.0",
    cpt: "99232",
    desc: "COPD exacerbation with respiratory infection",
  },
];

interface Props {
  onClose: () => void;
  onSubmitted: (auditId: string) => void;
}

export default function NewAuditForm({ onClose, onSubmitted }: Props) {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [patientId, setPatientId] = useState("");
  const [noteType, setNoteType] = useState<"surgical_note" | "discharge_summary">("surgical_note");
  const [content, setContent] = useState("");
  const [dx, setDx] = useState("");
  const [cpt, setCpt] = useState("");
  const [desc, setDesc] = useState("");

  // File upload state
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadScenario = (s: (typeof SCENARIOS)[0]) => {
    setPatientName(s.patient.name);
    setPatientId(s.patient.id);
    setNoteType(s.noteType);
    setContent(s.content);
    setDx(s.dx);
    setCpt(s.cpt);
    setDesc(s.desc);
  };

  const ACCEPTED = ".pdf,.docx,.doc,.png,.jpg,.jpeg,.bmp,.tiff,.tif,.webp";

  const handleFileUpload = async (file: File) => {
    const ext = "." + file.name.split(".").pop()?.toLowerCase();
    const allowed = ACCEPTED.split(",");
    if (!allowed.includes(ext)) {
      toast({ title: "Unsupported file", description: `Accepted: PDF, DOCX, PNG, JPG, etc.`, variant: "destructive" });
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      toast({ title: "File too large", description: "Max file size is 20MB.", variant: "destructive" });
      return;
    }

    setUploading(true);
    setUploadedFile(null);
    try {
      const result = await backend.audit.uploadDocument(file);
      setContent(result.extractedText);
      setUploadedFile(file.name);
      toast({ title: "Text extracted", description: `Extracted ${result.cleanedLength} chars from ${file.name}` });
    } catch (e: any) {
      console.error("Upload error", e);
      toast({ title: "Extraction failed", description: e.message || "Could not process file.", variant: "destructive" });
    } finally {
      setUploading(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const onFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
    e.target.value = ""; // reset so same file can be re-selected
  };

  const handleSubmit = async () => {
    if (!patientName || !patientId || !content) {
      toast({ title: "Missing fields", description: "Please fill in all required fields.", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const resp = await backend.audit.submit({
        clinicalNote: {
          id: `NOTE-${Date.now()}`,
          patientId,
          patientName,
          noteType,
          content,
          submittedAt: new Date(),
        },
        humanCoding: { diagnosisCode: dx, procedureCode: cpt, description: desc },
      });
      onSubmitted(resp.auditId);
    } catch (e) {
      console.error("Submit error", e);
      toast({ title: "Submission failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl shadow-black/50">
        {/* Header */}
        <div className="sticky top-0 bg-slate-900 border-b border-slate-800 px-6 py-4 flex items-center justify-between rounded-t-2xl z-10">
          <div>
            <h2 className="text-lg font-semibold text-white">New Audit Submission</h2>
            <p className="text-xs text-slate-500 mt-0.5">Submit a clinical note for AI audit</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-white transition-colors p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {/* Quick load scenarios */}
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wider mb-2">
              Quick Load Scenario
            </p>
            <div className="flex gap-2 flex-wrap">
              {SCENARIOS.map((s) => (
                <button
                  key={s.label}
                  onClick={() => loadScenario(s)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-blue-900/50 border border-slate-700 hover:border-blue-600 rounded-lg text-xs text-slate-400 hover:text-blue-300 transition-all"
                >
                  <Zap className="w-3 h-3" />
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Patient Info */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-400">Patient Name *</Label>
              <Input
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g. John Martinez"
                className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-400">Patient ID *</Label>
              <Input
                value={patientId}
                onChange={(e) => setPatientId(e.target.value)}
                placeholder="e.g. PT-2024-001"
                className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Note Type */}
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400">Note Type *</Label>
            <Select value={noteType} onValueChange={(v) => setNoteType(v as typeof noteType)}>
              <SelectTrigger className="bg-slate-800 border-slate-700 text-slate-200 focus:border-blue-500">
                <SelectValue />
              </SelectTrigger>
              <SelectContent className="bg-slate-800 border-slate-700">
                <SelectItem value="surgical_note" className="text-slate-200 focus:bg-slate-700">Surgical Note</SelectItem>
                <SelectItem value="discharge_summary" className="text-slate-200 focus:bg-slate-700">Discharge Summary</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Upload document */}
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400">Upload Medical Document</Label>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`relative flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed rounded-xl cursor-pointer transition-all duration-200 ${
                dragOver
                  ? "border-blue-500 bg-blue-950/30"
                  : uploading
                  ? "border-amber-600/50 bg-amber-950/10"
                  : uploadedFile
                  ? "border-emerald-600/50 bg-emerald-950/10"
                  : "border-slate-700 bg-slate-800/50 hover:border-slate-600 hover:bg-slate-800"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED}
                onChange={onFileSelect}
                className="hidden"
              />
              {uploading ? (
                <>
                  <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                  <p className="text-sm text-amber-400 font-medium">Extracting text...</p>
                  <p className="text-xs text-slate-500">Processing with OCR. This may take a moment.</p>
                </>
              ) : uploadedFile ? (
                <>
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  <p className="text-sm text-emerald-400 font-medium">Extracted from: {uploadedFile}</p>
                  <p className="text-xs text-slate-500">Click or drop another file to replace</p>
                </>
              ) : (
                <>
                  <Upload className="w-6 h-6 text-slate-500" />
                  <p className="text-sm text-slate-400 font-medium">Drop a medical report here or click to browse</p>
                  <p className="text-xs text-slate-600">PDF, DOCX, PNG, JPG, TIFF — max 20MB</p>
                </>
              )}
            </div>
          </div>

          {/* OR divider */}
          <div className="flex items-center gap-3">
            <div className="flex-1 h-px bg-slate-800" />
            <span className="text-xs text-slate-600 uppercase tracking-wider">or type manually</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          {/* Clinical note */}
          <div className="space-y-1.5">
            <Label className="text-xs text-slate-400">Clinical Note Content *</Label>
            <Textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={7}
              placeholder="Paste the surgical note or discharge summary here..."
              className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500 resize-none font-mono text-xs leading-relaxed"
            />
          </div>

          {/* Human coding */}
          <div className="border border-slate-800 rounded-xl p-4 space-y-4">
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wider">
              Human Coder Entry
            </p>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-400">ICD-10 Diagnosis Code</Label>
                <Input
                  value={dx}
                  onChange={(e) => setDx(e.target.value)}
                  placeholder="e.g. K37"
                  className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500 font-mono"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-400">CPT Procedure Code</Label>
                <Input
                  value={cpt}
                  onChange={(e) => setCpt(e.target.value)}
                  placeholder="e.g. 44950"
                  className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500 font-mono"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-400">Code Description</Label>
              <Input
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Brief description of the coding rationale"
                className="bg-slate-800 border-slate-700 text-slate-200 placeholder:text-slate-600 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Submit */}
          <div className="flex gap-3 pt-2">
            <Button
              variant="outline"
              onClick={onClose}
              className="flex-1 border-slate-700 text-slate-400 hover:text-white hover:border-slate-500 bg-transparent"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={submitting}
              className="flex-1 bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/30"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit for Audit"
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
