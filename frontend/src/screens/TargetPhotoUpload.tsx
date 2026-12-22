import type { ChangeEventHandler } from 'react';

type TargetPhotoUploadProps = {
  id: string;
  imageUploaded: boolean;
  analyzing: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
};

export default function TargetPhotoUpload({
  id,
  imageUploaded,
  analyzing,
  onChange,
}: TargetPhotoUploadProps) {
  return (
    <div className="target-photo-upload-control">
      <input
        id={id}
        className="target-photo-file-input"
        type="file"
        accept="image/*"
        capture="environment"
        onChange={onChange}
        disabled={analyzing}
      />
      <label
        htmlFor={id}
        className={`target-photo-upload-button ${analyzing ? 'is-disabled' : ''}`}
        aria-disabled={analyzing}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7.5h3l1.5-2h7l1.5 2h3A1.5 1.5 0 0 1 21.5 9v9a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 18V9A1.5 1.5 0 0 1 4 7.5Z" />
          <circle cx="12" cy="13" r="3.5" />
        </svg>
        <span className="target-photo-upload-copy">
          <strong>
            {analyzing
              ? 'Analyzing photo…'
              : imageUploaded
                ? 'Choose a new picture'
                : 'Choose a target picture'}
          </strong>
          <small>
            {imageUploaded
              ? 'Replace the current target photo'
              : 'Upload or take a clear target photo'}
          </small>
        </span>
        <span className="target-photo-upload-action">{imageUploaded ? 'Change' : 'Browse'}</span>
      </label>
    </div>
  );
}
