import React, { useState, useRef } from 'react';
import { Upload, X, CheckCircle2, AlertCircle, Loader2, BarChart3, Map as MapIcon, Info, RotateCcw, Clock, Download } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

interface LifestyleData {
    age: string;
    gender: string;
    education_years: string;
    physical_activity_level: string;
    sleep_hours: string;
    diet_quality: string;
    smoking_status: string;
    alcohol_intake: string;
    social_engagement: string;
    cognitive_activity: string;
    bmi: string;
    hypertension: boolean;
    diabetes: boolean;
    cardiovascular_disease: boolean;
    depression_score: string;
    family_history_AD: boolean;
}

const Predict: React.FC = () => {
    const [mriFile, setMriFile] = useState<File | null>(null);
    const [mriPreview, setMriPreview] = useState<string | null>(null);
    const [mriError, setMriError] = useState<string | null>(null);

    // Initial state for lifestyle factors, defaulted values
    const [lifestyle, setLifestyle] = useState<LifestyleData>({
        age: '',
        gender: '',
        education_years: '',
        physical_activity_level: '0',
        sleep_hours: '',
        diet_quality: '1',
        smoking_status: 'Never',
        alcohol_intake: '0',
        social_engagement: '1',
        cognitive_activity: '1',
        bmi: '',
        hypertension: false,
        diabetes: false,
        cardiovascular_disease: false,
        depression_score: '',
        family_history_AD: false,
    });

    const [isPredicting, setIsPredicting] = useState(false);
    const [predictionResult, setPredictionResult] = useState<any | null>(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadSuccess, setDownloadSuccess] = useState(false);

    const mriInputRef = useRef<HTMLInputElement>(null);
    const resultRef = useRef<HTMLDivElement>(null);

    /**
     * MRI Image Upload Handler
     * Validates file types and generates a local preview URL.
     */
    const handleMriChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        setMriError(null);
        if (!file) return;

        const validTypes = ['image/jpeg', 'image/jpg', 'image/png'];
        if (!validTypes.includes(file.type)) {
            setMriError('Invalid file type. Please upload a .jpg, .jpeg, or .png image.');
            setMriFile(null);
            setMriPreview(null);
            return;
        }

        setMriFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setMriPreview(reader.result as string);
        reader.readAsDataURL(file);
    };

    /**
     * Lifestyle Data Handler
     * Synchronizes form inputs (selects, numbers, and checkboxes) with the lifestyle state.
     */
    const handleLifestyleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        const val = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;
        setLifestyle(prev => ({ ...prev, [name]: val }));
    };

    /**
     * Core Prediction Logic
     * Packages MRI and Lifestyle data into FormData and sends it to the Flask backend.
     * On success, maps the multi-modal response into the local results state.
     */
    const runPrediction = async () => {
        if (!mriFile) return;
        setIsPredicting(true);
        setPredictionResult(null);
        setMriError(null);

        try {
            const formData = new FormData();
            formData.append('mri_image', mriFile);

            Object.entries(lifestyle).forEach(([key, value]) => {
                if (typeof value === 'boolean') {
                    formData.append(key, value ? '1' : '0');
                } else {
                    formData.append(key, value.toString());
                }
            });

            const response = await fetch('http://localhost:5000/predict', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();

            if (!response.ok) {
                const errorMsg = data.errors ? data.errors.join(', ') : (data.error || 'Prediction failed');
                throw new Error(errorMsg);
            }


            setPredictionResult({
                class: data.final_prediction || "Unknown",
                confidence: data.final_confidence ? (data.final_confidence * 100).toFixed(1) : "0.0",
                probabilities: data.final_probabilities,
                xai: data.xai,
                heatmap_views: data.mri_prediction?.heatmap_views || data.xai?.heatmap_views,
                timestamp: new Date().toLocaleString('en-GB', {
                    timeZone: 'Asia/Colombo',
                    year: 'numeric', month: 'long', day: 'numeric',
                    hour: '2-digit', minute: '2-digit', second: '2-digit'
                })
            });

            setTimeout(() => {
                resultRef.current?.scrollIntoView({ behavior: 'smooth' });
            }, 500);

        } catch (error: any) {
            console.error('Prediction Error:', error);
            setMriError(error.message || 'An unexpected error occurred during prediction.');
        } finally {
            setIsPredicting(false);
        }
    };

    const downloadReport = async () => {
        const reportElement = document.getElementById('report-template');
        if (!reportElement) return;

        setIsDownloading(true);
        setDownloadSuccess(false);

        // Make temporarily visible for capture
        reportElement.style.display = 'block';

        try {
            const canvas = await html2canvas(reportElement, {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/png');
            const pdfWidth = 210; // mm
            const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
            const pdf = new jsPDF('p', 'mm', [pdfWidth, pdfHeight]);

            pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
            const now = new Date();
            const timestamp = now.toLocaleString('en-GB', {
                timeZone: 'Asia/Colombo',
                year: 'numeric', month: '2-digit', day: '2-digit',
                hour: '2-digit', minute: '2-digit', second: '2-digit',
                hour12: false
            }).replace(/\//g, '-').replace(', ', '_').replace(/:/g, '-');
            pdf.save(`MindTracker-Report-${predictionResult.class}_${timestamp}.pdf`);

            setDownloadSuccess(true);
            setTimeout(() => setDownloadSuccess(false), 5000); // Reset after 5s
        } catch (error) {
            console.error('PDF Generation Error:', error);
        } finally {
            reportElement.style.display = 'none';
            setIsDownloading(false);
        }
    };

    /**
     * State Reset
     * Clears all inputs and results to start a fresh diagnostic session.
     */
    const clearAll = () => {
        setMriFile(null);
        setMriPreview(null);
        setPredictionResult(null);
        setLifestyle({
            age: '', gender: '', education_years: '', physical_activity_level: '1',
            sleep_hours: '', diet_quality: '1', smoking_status: 'Never', alcohol_intake: '0',
            social_engagement: '1', cognitive_activity: '1', bmi: '',
            hypertension: false, diabetes: false, cardiovascular_disease: false,
            depression_score: '', family_history_AD: false,
        });
        if (mriInputRef.current) mriInputRef.current.value = '';
    };

    // Ensures all required fields are filled before enabling prediction
    const isFormValid = lifestyle.age && lifestyle.gender && lifestyle.education_years && lifestyle.bmi && lifestyle.sleep_hours && lifestyle.depression_score;

    return (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
            {/* Hidden Report Template */}
            <div id="report-template" style={{ display: 'none', width: '800px', padding: '40px', background: 'white' }}>
                <div style={{ borderBottom: '4px solid #0089D1', paddingBottom: '20px', marginBottom: '30px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                        <h1 style={{ fontSize: '32px', fontWeight: '900', color: '#0f172a', margin: '0' }}>MindTracker Analysis</h1>
                        <p style={{ color: '#64748b', fontSize: '14px', margin: '4px 0 0' }}>Clinical Diagnostic Report • {predictionResult?.timestamp}</p>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '40px' }}>
                    <div>
                        <h3 style={{ fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: '12px' }}>Patient MRI & Heatmap (XAI)</h3>
                        <img
                            src={predictionResult?.xai?.gradcam_base64 ? `data:image/png;base64,${predictionResult.xai.gradcam_base64}` : mriPreview!}
                            style={{ width: '100%', borderRadius: '24px', boxShadow: '0 4px 12px rgba(0,0,0,0.1)', border: '1px solid #e2e8f0' }}
                            alt="MRI/Heatmap"
                        />
                    </div>
                    <div style={{ background: '#f8fafc', padding: '30px', borderRadius: '32px', border: '1px solid #f1f5f9' }}>
                        <h3 style={{ fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: '20px' }}>Final Assessment</h3>
                        <div style={{ marginBottom: '24px' }}>
                            <p style={{ margin: '0', fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>Detected Stage</p>
                            <p style={{ margin: '0', fontSize: '28px', fontWeight: '900', color: '#0089D1' }}>{predictionResult?.class}</p>
                        </div>
                        <div>
                            <p style={{ margin: '0', fontSize: '12px', color: '#64748b', fontWeight: 'bold' }}>System Confidence</p>
                            <p style={{ margin: '0', fontSize: '28px', fontWeight: '900', color: '#0f172a' }}>{predictionResult?.confidence} %</p>
                        </div>
                    </div>
                </div>

                <div style={{ marginBottom: '30px' }}>
                    <h3 style={{ fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: '20px' }}>Contributing Lifestyle Factors</h3>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
                        {predictionResult?.xai?.top_features?.filter((item: any) => {
                            const maxVal = Math.max(...predictionResult.xai.top_features.map((f: any) => f.impact));
                            return (item.impact / maxVal) * 100 >= 0.5;
                        }).map((item: any, i: number) => {
                            const maxVal = Math.max(...predictionResult.xai.top_features.map((f: any) => f.impact));
                            const relImportance = (item.impact / maxVal) * 100;
                            return (
                                <div key={i} style={{ padding: '12px 20px', background: '#f1f5f9', borderRadius: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                    <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#475569', textTransform: 'capitalize' }}>{item.feature.replace(/_/g, ' ')}</span>
                                    <span style={{ fontSize: '12px', fontWeight: '900', color: '#0089D1' }}>{relImportance.toFixed(0)}%</span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '30px', marginBottom: '40px' }}>
                    <div style={{ background: '#f8fafc', padding: '25px', borderRadius: '24px', border: '1px solid #e2e8f0' }}>
                        <h3 style={{ fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', color: '#94a3b8', letterSpacing: '0.1em', marginBottom: '15px' }}>MRI Findings</h3>
                        <p style={{ margin: '0', fontSize: '13px', lineHeight: '1.6', color: '#334155', fontWeight: '500' }}>
                            Neural patterns identified in the MRI scan are consistent with <strong>{predictionResult?.class}</strong> Alzheimer's stage.
                            The heatmap highlights specific structural deviations in the brain regions associated with this stage's diagnostic markers.
                        </p>
                    </div>
                    <div style={{ background: predictionResult?.class === 'NonDemented' ? '#dcfce7' : (predictionResult?.class === 'VeryMildDemented' ? '#fef9c3' : '#fee2e2'), padding: '25px', borderRadius: '24px', border: `1px solid ${predictionResult?.class === 'NonDemented' ? '#166534' : (predictionResult?.class === 'VeryMildDemented' ? '#854d0e' : '#991b1b')}`, color: predictionResult?.class === 'NonDemented' ? '#166534' : (predictionResult?.class === 'VeryMildDemented' ? '#854d0e' : '#991b1b') }}>
                        <h3 style={{ fontSize: '10px', fontWeight: '900', textTransform: 'uppercase', opacity: 0.7, letterSpacing: '0.1em', marginBottom: '15px' }}>Risk & Precautions</h3>
                        <p style={{ margin: '0 0 10px 0', fontSize: '14px', fontWeight: '900' }}>
                            Risk Level: {predictionResult?.class === 'NonDemented' ? 'LOW' : (predictionResult?.class === 'VeryMildDemented' ? 'MODERATE' : (predictionResult?.class === 'MildDemented' ? 'HIGH' : 'CRITICAL'))}
                        </p>
                        <ul style={{ margin: '0', paddingLeft: '20px', fontSize: '12px', lineHeight: '1.5' }}>
                            {predictionResult?.class === 'NonDemented' && (
                                <>
                                    <li>Maintain a brain-healthy diet (Mediterranean/MIND)</li>
                                    <li>Engage in 150min aerobic activity weekly</li>
                                    <li>Annual neurological screening</li>
                                </>
                            )}
                            {predictionResult?.class === 'VeryMildDemented' && (
                                <>
                                    <li>Increase cognitive and social activities</li>
                                    <li>Review cardiovascular health markers</li>
                                    <li>Semi-annual memory assessments</li>
                                </>
                            )}
                            {predictionResult?.class === 'MildDemented' && (
                                <>
                                    <li>Consult a neurologist for clinical evaluation</li>
                                    <li>Implement structured daily routines</li>
                                    <li>Evaluate safety and support systems</li>
                                </>
                            )}
                            {predictionResult?.class === 'ModerateDemented' && (
                                <>
                                    <li>Immediate specialist consultation</li>
                                    <li>24/7 supervision and home safety audit</li>
                                    <li>Discuss pharmaceutical management options</li>
                                </>
                            )}
                        </ul>
                    </div>
                </div>

                <div style={{ marginTop: '50px', borderTop: '1px solid #f1f5f9', paddingTop: '20px', textAlign: 'center' }}>
                    <p style={{ fontSize: '10px', color: '#94a3b8', margin: '0' }}>MindTracker Multimodal AI Diagnostic System • Confidential Medical Record</p>
                </div>
            </div>

            <div className="mb-10 flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-black text-slate-900 leading-tight">Stage Detection</h2>
                    <p className="text-slate-600 mt-2">Provide your data for high-precision Alzheimer's stage analysis.</p>
                </div>
                <div className="hidden sm:flex items-center gap-2 px-4 py-2 bg-primary-50 text-primary-700 rounded-full text-sm font-bold">
                    <Info className="w-4 h-4" />
                    Multimodal AI Engine
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
                <div className="lg:col-span-4 space-y-6">
                    <label className="block text-sm font-black text-slate-400 uppercase tracking-[0.2em]">
                        Section A: MRI Image
                    </label>
                    <div className={`relative border-2 border-dashed rounded-[32px] p-6 transition-all h-[400px] flex flex-col items-center justify-center ${mriPreview ? 'border-primary-500 bg-primary-50/10' : 'border-slate-200 hover:border-primary-400 bg-white shadow-sm'}`}>
                        {mriPreview ? (
                            <div className="relative w-full h-full flex flex-col items-center">
                                <img src={mriPreview} alt="MRI Preview" className="w-full h-full object-cover rounded-[24px] shadow-lg border border-slate-200" />
                                <button onClick={() => { setMriFile(null); setMriPreview(null); setMriError(null); }} className="absolute -top-3 -right-3 p-3 bg-red-500 text-white rounded-full shadow-2xl hover:bg-red-600 transition-all hover:scale-110">
                                    <X className="w-5 h-5" />
                                </button>
                                <div className="absolute bottom-4 left-4 flex items-center gap-2 text-white font-bold text-xs bg-black/50 backdrop-blur-md px-3 py-1.5 rounded-full">
                                    <CheckCircle2 className="w-4 h-4 text-primary-400" />
                                    MRI Ready
                                </div>
                            </div>
                        ) : (
                            <div onClick={() => mriInputRef.current?.click()} className="flex flex-col items-center justify-center cursor-pointer group w-full h-full">
                                <div className="bg-slate-50 p-6 rounded-[24px] mb-5 group-hover:bg-primary-50 transition-colors">
                                    <Upload className="w-10 h-10 text-slate-300 group-hover:text-primary-500 transition-colors" />
                                </div>
                                <p className="text-slate-900 font-bold text-lg mb-1 text-center">Click to upload MRI</p>
                                <p className="text-slate-400 text-xs font-bold text-center">JPG, PNG (REQUIRED)</p>
                                <input type="file" ref={mriInputRef} onChange={handleMriChange} className="hidden" accept=".jpg,.jpeg,.png" />
                            </div>
                        )}
                    </div>
                    {mriError && (
                        <div className="flex items-center gap-3 px-5 py-4 bg-red-50 border border-red-100 rounded-[24px] text-red-600 animate-in fade-in slide-in-from-top-4">
                            <AlertCircle className="w-5 h-5 shrink-0" />
                            <p className="text-xs font-bold leading-relaxed">{mriError}</p>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-8 space-y-6">
                    <label className={`block text-sm font-black uppercase tracking-[0.2em] ${mriFile ? 'text-slate-400' : 'text-slate-200'}`}>
                        Section B: Lifestyle & Clinical Data
                    </label>
                    <div className={`bg-white border rounded-[32px] p-8 transition-all ${mriFile ? 'opacity-100 shadow-xl border-slate-100' : 'opacity-40 cursor-not-allowed border-slate-50 bg-slate-50'}`}>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Age</label>
                                <input type="number" name="age" value={lifestyle.age} onChange={handleLifestyleChange} disabled={!mriFile} placeholder="e.g. 70" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Education Years</label>
                                <input type="number" name="education_years" value={lifestyle.education_years} onChange={handleLifestyleChange} disabled={!mriFile} placeholder="e.g. 15" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">BMI</label>
                                <input type="number" step="0.1" name="bmi" value={lifestyle.bmi} onChange={handleLifestyleChange} disabled={!mriFile} placeholder="e.g. 24.5" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Sleep Hours</label>
                                <input type="number" step="0.1" name="sleep_hours" value={lifestyle.sleep_hours} onChange={handleLifestyleChange} disabled={!mriFile} placeholder="e.g. 7.5" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Depression Score (0-30)</label>
                                <input type="number" name="depression_score" value={lifestyle.depression_score} onChange={handleLifestyleChange} disabled={!mriFile} placeholder="0-30" className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all" />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Gender</label>
                                <select name="gender" value={lifestyle.gender} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all appearance-none cursor-pointer">
                                    <option value="">Select</option>
                                    <option value="Male">Male</option>
                                    <option value="Female">Female</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Smoking Status</label>
                                <select name="smoking_status" value={lifestyle.smoking_status} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all appearance-none cursor-pointer">
                                    <option value="Never">Never</option>
                                    <option value="Former">Former</option>
                                    <option value="Current">Current</option>
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Alcohol Intake (0-4)</label>
                                <select name="alcohol_intake" value={lifestyle.alcohol_intake} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all">
                                    {[0, 1, 2, 3, 4].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Activity Level (1-5)</label>
                                <select name="physical_activity_level" value={lifestyle.physical_activity_level} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all">
                                    {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Diet Quality (1-5)</label>
                                <select name="diet_quality" value={lifestyle.diet_quality} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all">
                                    {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Social Engagement (1-5)</label>
                                <select name="social_engagement" value={lifestyle.social_engagement} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all">
                                    {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Cognitive Activity (1-5)</label>
                                <select name="cognitive_activity" value={lifestyle.cognitive_activity} onChange={handleLifestyleChange} disabled={!mriFile} className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-4 py-3 font-bold text-slate-700 outline-none focus:bg-white focus:border-primary-500 transition-all">
                                    {[1, 2, 3, 4, 5].map(v => <option key={v} value={v}>{v}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="mt-10 pt-8 border-t border-slate-50 flex flex-wrap gap-4">
                            {[
                                { id: 'hypertension', label: 'Hypertension' },
                                { id: 'diabetes', label: 'Diabetes' },
                                { id: 'cardiovascular_disease', label: 'Heart Disease' },
                                { id: 'family_history_AD', label: 'AD Family History' },
                            ].map((item) => (
                                <label key={item.id} className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl border cursor-pointer transition-all ${lifestyle[item.id as keyof LifestyleData] ? 'bg-primary-600 border-primary-600 text-white shadow-lg' : 'bg-slate-50 border-slate-100 text-slate-600'} ${!mriFile && 'pointer-events-none opacity-50'}`}>
                                    <input type="checkbox" name={item.id} checked={!!lifestyle[item.id as keyof LifestyleData]} onChange={handleLifestyleChange} className="hidden" />
                                    <span className="text-xs font-black uppercase tracking-widest">{item.label}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="mt-20 text-center relative z-10">
                <button onClick={runPrediction} disabled={!mriFile || !isFormValid || isPredicting} className="group relative inline-flex items-center justify-center gap-4 px-12 py-4 bg-slate-900 text-white text-lg font-black rounded-full shadow-3xl disabled:opacity-30 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95">
                    {isPredicting ? <Loader2 className="w-5 h-5 animate-spin" /> : <>PREDICT <RotateCcw className="w-5 h-5" /></>}
                </button>
            </div>

            {predictionResult && (
                <div ref={resultRef} className="mt-20 relative animate-in fade-in slide-in-from-bottom-20 duration-1000">
                    <div className="bg-white rounded-[40px] border border-slate-100 shadow-2xl overflow-hidden max-w-6xl mx-auto">
                        <div className="bg-[#0089D1] p-10 text-white flex flex-col md:flex-row items-center justify-between gap-8">
                            <div className="text-center md:text-left space-y-2">
                                <div className="inline-block px-4 py-1.5 bg-white/20 backdrop-blur-md rounded-full text-[10px] font-black uppercase tracking-[0.3em] mb-2">Analysis Complete</div>
                                <h3 className="text-5xl font-black tracking-tight">{predictionResult.class}</h3>
                            </div>
                            <div className="bg-white/10 backdrop-blur-3xl rounded-[32px] p-8 border border-white/20 text-center min-w-[240px]">
                                <p className="text-white/60 text-[10px] font-black uppercase mb-1 tracking-[0.4em]">Confidence Score</p>
                                <p className="text-6xl font-black tabular-nums">{predictionResult.confidence}%</p>
                            </div>
                        </div>

                        <div className="p-10 space-y-12">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
                                <div className="space-y-6">
                                    <div className="flex items-center gap-4 text-slate-900 border-b border-slate-50 pb-4">
                                        <div className="bg-primary-50 p-2.5 rounded-xl"><MapIcon className="w-5 h-5 text-primary-600" /></div>
                                        <h4 className="text-xl font-black tracking-tight text-slate-800">Diagnostic Heatmaps (XAI)</h4>
                                    </div>

                                    {predictionResult.xai?.all_heatmaps ? (
                                        <div className="grid grid-cols-2 gap-4">
                                            {Object.entries(predictionResult.xai.all_heatmaps).map(([className, b64]: any) => (
                                                <div key={className} className={`space-y-2 p-3 rounded-2xl border transition-all ${className === predictionResult.class ? 'bg-primary-50/50 border-primary-200' : 'bg-slate-50 border-slate-100 opacity-60'}`}>
                                                    <div className="flex justify-between items-center px-1">
                                                        <p className="text-[9px] font-black uppercase tracking-tight text-slate-500 truncate max-w-[100px]">{className.replace(/Demented/g, '')} Stage</p>
                                                    </div>
                                                    <div className="aspect-square bg-white rounded-xl overflow-hidden border border-slate-200 shadow-sm">
                                                        <img src={`data:image/png;base64,${b64}`} alt={className} className="w-full h-full object-cover" />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <div className="aspect-[4/3] bg-slate-50 border border-slate-100 rounded-[32px] flex flex-col items-center justify-center relative shadow-inner overflow-hidden group">
                                            <img src={mriPreview!} className="w-full h-full object-cover opacity-5 blur-2xl absolute scale-150 transition-all duration-1000 group-hover:scale-125" />
                                            <div className="relative text-center space-y-3 p-8">
                                                <p className="text-slate-900 font-black text-xl tracking-tight opacity-30">Heatmap Analysis</p>
                                                <span className="inline-block px-5 py-2 bg-white text-primary-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-primary-50 shadow-sm animate-pulse">Generating Heatmap...</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-6 flex flex-col">
                                    <div className="flex items-center gap-4 text-slate-900 border-b border-slate-50 pb-4">
                                        <div className="bg-primary-50 p-2.5 rounded-xl"><BarChart3 className="w-5 h-5 text-primary-600" /></div>
                                        <h4 className="text-xl font-black tracking-tight text-slate-800">Factors Influencing Result</h4>
                                    </div>
                                    <div className="bg-slate-50 border border-slate-100 rounded-[32px] p-6 shadow-inner flex flex-col">
                                        <div className="grid grid-cols-2 gap-3">
                                            {predictionResult.xai?.top_features && predictionResult.xai.top_features.length > 0 ? (
                                                predictionResult.xai.top_features.filter((item: any) => {
                                                    const maxImpact = Math.max(...predictionResult.xai.top_features.map((f: any) => f.impact));
                                                    return (item.impact / maxImpact) * 100 >= 0.5; // Rounds to at least 1%
                                                }).map((item: any, i: number) => {
                                                    const maxImpact = Math.max(...predictionResult.xai.top_features.map((f: any) => f.impact));
                                                    const widthPerc = (item.impact / maxImpact) * 100;
                                                    return (
                                                        <div key={i} className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm flex flex-col justify-between group hover:border-primary-200 transition-all">
                                                            <div className="flex justify-between items-start mb-2">
                                                                <span className="text-[9px] font-black text-slate-500 uppercase tracking-tight leading-tight group-hover:text-primary-600 transition-colors capitalize line-clamp-2">{item.feature.replace(/_/g, ' ')}</span>
                                                                <span className="text-[10px] font-black text-primary-600 ml-2">{widthPerc.toFixed(0)}%</span>
                                                            </div>
                                                            <div className="h-1.5 bg-slate-50 rounded-full w-full relative overflow-hidden ring-1 ring-slate-100/50">
                                                                <div className="absolute inset-y-0 left-0 bg-primary-500 rounded-full transition-all duration-1000 ease-out" style={{ width: `${widthPerc}%` }} />
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            ) : (
                                                <div className="h-full flex flex-col items-center justify-center text-center opacity-30">
                                                    <Loader2 className="w-10 h-10 mb-4 animate-spin" />
                                                    <p className="font-black uppercase tracking-widest text-xs">Awaiting Analysis...</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div className="bg-white p-8 rounded-[32px] border border-slate-100 shadow-sm space-y-4">
                                    <div className="flex items-center gap-3">
                                        <div className="bg-primary-50 p-2 rounded-xl"><MapIcon className="w-4 h-4 text-primary-600" /></div>
                                        <h5 className="text-sm font-black uppercase tracking-widest text-slate-400">MRI Findings Analysis</h5>
                                    </div>
                                    <p className="text-slate-600 font-medium leading-relaxed">
                                        The diagnostic heatmap identifies structural neural patterns consistent with the <span className="text-slate-900 font-bold">{predictionResult.class}</span> stage.
                                        Specifically, regions of focus in the scan align with validated MRI biomarkers for this classification.
                                    </p>
                                </div>
                                <div className={`${predictionResult.class === 'NonDemented' ? 'bg-green-50/50 border-green-100' : (predictionResult.class === 'VeryMildDemented' ? 'bg-amber-50/50 border-amber-100' : 'bg-red-50/50 border-red-100')} p-8 rounded-[32px] border shadow-sm space-y-4`}>
                                    <div className="flex items-center gap-3">
                                        <div className={`${predictionResult.class === 'NonDemented' ? 'bg-green-100' : (predictionResult.class === 'VeryMildDemented' ? 'bg-amber-100' : 'bg-red-100')} p-2 rounded-xl`}>
                                            <AlertCircle className={`w-4 h-4 ${predictionResult.class === 'NonDemented' ? 'text-green-600' : (predictionResult.class === 'VeryMildDemented' ? 'text-amber-600' : 'text-red-600')}`} />
                                        </div>
                                        <h5 className={`text-sm font-black uppercase tracking-widest ${predictionResult.class === 'NonDemented' ? 'text-green-700' : (predictionResult.class === 'VeryMildDemented' ? 'text-amber-700' : 'text-red-700')}`}>Risk & Precautions</h5>
                                    </div>
                                    <div className="space-y-3">
                                        <p className={`text-xs font-black uppercase tracking-[0.2em] ${predictionResult.class === 'NonDemented' ? 'text-green-600' : (predictionResult.class === 'VeryMildDemented' ? 'text-amber-600' : 'text-red-600')}`}>
                                            Risk Status: {predictionResult.class === 'NonDemented' ? 'LOW' : (predictionResult.class === 'VeryMildDemented' ? 'MODERATE' : (predictionResult.class === 'MildDemented' ? 'HIGH' : 'CRITICAL'))}
                                        </p>
                                        <ul className="space-y-2">
                                            {predictionResult.class === 'NonDemented' && (
                                                <>
                                                    <li className="flex items-start gap-2 text-sm text-green-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 shrink-0" />
                                                        Maintain a brain-healthy diet (Mediterranean/MIND)
                                                    </li>
                                                    <li className="flex items-start gap-2 text-sm text-green-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 shrink-0" />
                                                        Engage in 150min aerobic activity weekly
                                                    </li>
                                                </>
                                            )}
                                            {predictionResult.class === 'VeryMildDemented' && (
                                                <>
                                                    <li className="flex items-start gap-2 text-sm text-amber-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                                                        Increase cognitive and social activity engagement
                                                    </li>
                                                    <li className="flex items-start gap-2 text-sm text-amber-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 mt-1.5 shrink-0" />
                                                        Semi-annual memory assessments for monitoring
                                                    </li>
                                                </>
                                            )}
                                            {predictionResult.class === 'MildDemented' && (
                                                <>
                                                    <li className="flex items-start gap-2 text-sm text-red-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                                                        Consult a neurologist for further clinical evaluation
                                                    </li>
                                                    <li className="flex items-start gap-2 text-sm text-red-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                                                        Implement structured daily routines for support
                                                    </li>
                                                </>
                                            )}
                                            {predictionResult.class === 'ModerateDemented' && (
                                                <>
                                                    <li className="flex items-start gap-2 text-sm text-red-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                                                        Immediate specialist consultation is recommended
                                                    </li>
                                                    <li className="flex items-start gap-2 text-sm text-red-800 font-medium">
                                                        <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 shrink-0" />
                                                        Assess home safety and 24/7 care support needs
                                                    </li>
                                                </>
                                            )}
                                        </ul>
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col md:flex-row items-center justify-between gap-8 pt-8 border-t border-slate-100">
                                <div className="flex items-center gap-4">
                                    <div className="px-6 py-3 bg-slate-900 text-white rounded-2xl flex items-center gap-4">
                                        <Clock className="w-5 h-5 text-primary-400" />
                                        <div className="h-4 w-px bg-white/20" />
                                        <span className="text-[11px] font-black uppercase tracking-[0.2em]">{predictionResult.timestamp}</span>
                                    </div>
                                </div>
                                <div className="flex gap-4 w-full md:w-auto relative">
                                    <button onClick={downloadReport} disabled={isDownloading} className={`flex-1 md:flex-none flex items-center justify-center gap-3 ${downloadSuccess ? 'bg-green-600' : 'bg-primary-600'} text-white px-10 py-5 rounded-[24px] font-black hover:bg-primary-700 shadow-2xl shadow-primary-200 text-sm transition-all hover:-translate-y-1 active:scale-95 disabled:opacity-50`}>
                                        {isDownloading ? <Loader2 className="w-5 h-5 animate-spin" /> : (downloadSuccess ? <CheckCircle2 className="w-5 h-5" /> : <Download className="w-5 h-5" />)}
                                        {isDownloading ? 'GENERATING...' : (downloadSuccess ? 'REPORT SAVED!' : 'DOWNLOAD REPORT')}
                                    </button>
                                    {downloadSuccess && (
                                        <div className="absolute -top-12 left-1/2 -translate-x-1/2 bg-green-100 text-green-700 px-4 py-2 rounded-xl text-xs font-bold border border-green-200 animate-in fade-in slide-in-from-bottom-2 whitespace-nowrap">
                                            PDF Downloaded Successfully
                                        </div>
                                    )}
                                    <button onClick={clearAll} className="flex-1 md:flex-none px-10 py-5 text-slate-400 font-black uppercase tracking-widest text-[11px] hover:text-slate-900 border border-slate-200 rounded-[24px] transition-all hover:bg-slate-50">
                                        New Prediction
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Predict;
