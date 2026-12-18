import { useRef, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { PLACEHOLDER_PRODUCT_IMAGE } from '../lib/format';
import Button from './ui/Button';
import { Input } from './ui/Field';

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_BYTES = 5 * 1024 * 1024;

/**
 * Product photo: upload to the public product-images bucket (into the uploader's own folder,
 * which storage policies require) or, for admins, paste an existing image URL.
 */
const ProductImageField = ({ value, onChange, allowUrl = false, hint }) => {
    const { user } = useAuth();
    const inputRef = useRef(null);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState(null);

    const upload = async (file) => {
        if (!file) return;
        if (!ACCEPTED.includes(file.type)) {
            setError('Use a JPEG, PNG or WebP image.');
            return;
        }
        if (file.size > MAX_BYTES) {
            setError('Images must be 5 MB or smaller.');
            return;
        }
        setUploading(true);
        setError(null);
        const extension = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[file.type];
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
        const { error: uploadError } = await supabase.storage.from('product-images').upload(path, file, { contentType: file.type });
        setUploading(false);
        if (uploadError) {
            setError(`Upload failed: ${uploadError.message}`);
            return;
        }
        onChange(supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl);
    };

    return (
        <div className="space-y-2">
            <p className="text-sm font-medium text-ink">Photo <span className="text-xs font-normal text-muted">Optional</span></p>
            <div className="flex items-center gap-4">
                <div className="size-20 shrink-0 overflow-hidden rounded-md border border-line bg-surface p-1.5">
                    <img src={value || PLACEHOLDER_PRODUCT_IMAGE} alt="" className="size-full object-contain" />
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()} loading={uploading}>
                        <ImagePlus /> {value ? 'Replace photo' : 'Upload photo'}
                    </Button>
                    {value && (
                        <Button variant="ghost" size="sm" onClick={() => onChange('')}><X /> Remove</Button>
                    )}
                </div>
                <input
                    ref={inputRef}
                    type="file"
                    accept={ACCEPTED.join(',')}
                    className="sr-only"
                    onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ''; }}
                />
            </div>
            {error ? <p className="text-[13px] text-red-600" role="alert">{error}</p> : (
                <p className="text-[13px] text-muted">{hint || 'A clear photo of the pack on a plain background. JPEG, PNG or WebP, up to 5 MB.'}</p>
            )}
            {allowUrl && (
                <Input aria-label="Image URL" type="url" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image URL" />
            )}
        </div>
    );
};

export default ProductImageField;
