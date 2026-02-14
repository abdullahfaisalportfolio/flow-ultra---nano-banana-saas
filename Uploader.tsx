
import React from 'react';

interface UploaderProps {
  label: string;
  onUpload: (base64: string) => void;
  preview?: string;
}

export const Uploader: React.FC<UploaderProps> = ({ label, onUpload, preview }) => {
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        onUpload(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="relative group overflow-hidden rounded-xl bg-zinc-900 border-2 border-dashed border-zinc-800 hover:border-blue-500 transition-all p-4 text-center">
      {preview ? (
        <div className="relative h-32 w-full">
          <img src={preview} alt="Preview" className="h-full w-full object-cover rounded-lg" />
          <button 
            onClick={() => onUpload('')}
            className="absolute top-1 right-1 bg-red-500/80 p-1 rounded-full text-white text-xs"
          >
            <i className="fas fa-times"></i>
          </button>
        </div>
      ) : (
        <label className="cursor-pointer block">
          <div className="flex flex-col items-center gap-2">
            <i className="fas fa-cloud-upload-alt text-2xl text-zinc-500 group-hover:text-blue-500"></i>
            <span className="text-sm font-medium text-zinc-400 group-hover:text-zinc-200">{label}</span>
          </div>
          <input type="file" className="hidden" accept="image/*" onChange={handleFileChange} />
        </label>
      )}
    </div>
  );
};
