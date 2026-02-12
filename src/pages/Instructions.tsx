import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Image, FileText, Play, ArrowLeft, ArrowRight } from 'lucide-react';

const Instructions: React.FC = () => {
    const navigate = useNavigate();

    const steps = [
        {
            icon: <Image className="w-8 h-8 text-primary-600" />,
            title: "Step 1: Upload MRI",
            description: "Upload a brain MRI scan in .jpg, .jpeg, or .png format. Ensure the image is clear and provides a good view of the brain structure."
        },
        {
            icon: <FileText className="w-8 h-8 text-primary-600" />,
            title: "Step 2: Upload Lifestyle Data",
            description: "Upload lifestyle information such as age, education, and health metrics. This helps provide context for the staging."
        },
        {
            icon: <Play className="w-8 h-8 text-primary-600" />,
            title: "Step 3: Run Prediction",
            description: "Click the 'Predict' button. Our AI model will process the data and display the results along with explainability maps."
        }
    ];

    return (
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
            <div className="text-center mb-12">
                <h2 className="text-3xl font-bold text-slate-900 sm:text-4xl">How to use MindTracker</h2>
                <p className="mt-4 text-lg text-slate-600">Follow these simple steps to get an AI-powered Alzheimer's stage detection.</p>
            </div>

            <div className="space-y-8">
                {steps.map((step, index) => (
                    <div key={index} className="flex gap-6 p-6 bg-white rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden group">
                        <div className="absolute top-0 left-0 w-1.5 h-full bg-primary-600 opacity-0 group-hover:opacity-100 transition-opacity"></div>
                        <div className="flex-shrink-0 bg-primary-50 rounded-xl w-16 h-16 flex items-center justify-center">
                            {step.icon}
                        </div>
                        <div>
                            <h3 className="text-xl font-bold text-slate-900 mb-2">{step.title}</h3>
                            <p className="text-slate-600 leading-relaxed">{step.description}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="mt-12 flex items-center justify-between">
                <button
                    onClick={() => navigate('/')}
                    className="btn-secondary flex items-center gap-2"
                >
                    <ArrowLeft className="w-4 h-4" />
                    Go Back
                </button>
                <button
                    onClick={() => navigate('/predict')}
                    className="btn-primary flex items-center gap-2"
                >
                    Proceed to Predict
                    <ArrowRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
};

export default Instructions;
