import { Component, inject, signal } from '@angular/core';
import { StaffService } from '../../services/staff.service';
import { GalleryService, GALLERY_TABS } from '../../services/gallery.service';
import { GalleryPhoto } from '../../models';

@Component({
  selector: 'app-staff-photos',
  templateUrl: './staff-photos.html',
})
export class StaffPhotos {
  private staffService = inject(StaffService);
  private galleryService = inject(GalleryService);

  tabs = GALLERY_TABS;
  photos = signal<GalleryPhoto[]>([]);

  tab = signal('food');
  caption = signal('');
  file = signal<File | null>(null);

  error = signal('');
  uploading = signal(false);

  constructor() {
    this.load();
  }

  load() {
    this.galleryService.getPhotos().subscribe((photos) => this.photos.set(photos));
  }

  photosIn(tab: string) {
    return this.photos().filter((photo) => photo.tab === tab);
  }

  chooseFile(input: HTMLInputElement) {
    this.file.set(input.files?.[0] ?? null);
  }

  async upload(input: HTMLInputElement) {
    const file = this.file();
    if (!file) {
      this.error.set('Please choose a photo.');
      return;
    }
    // The description is the photo's alt text for screen readers
    if (!this.caption().trim()) {
      this.error.set('Please describe the photo.');
      return;
    }
    this.error.set('');
    this.uploading.set(true);

    try {
      // Phone photos can be huge, so shrink them before sending
      const image = await resizePhoto(file);

      this.staffService.addPhoto(this.tab(), this.caption(), image).subscribe({
        next: () => {
          this.caption.set('');
          this.file.set(null);
          input.value = '';
          this.uploading.set(false);
          this.load();
        },
        error: (err) => {
          this.error.set(err.error?.error ?? 'Upload failed.');
          this.uploading.set(false);
        },
      });
    } catch {
      this.error.set("That file couldn't be opened as a photo.");
      this.uploading.set(false);
    }
  }

  remove(photo: GalleryPhoto) {
    this.staffService.deletePhoto(photo.id).subscribe(() => this.load());
  }
}

// Shrinks a photo to at most 1600 pixels on its longest side, as a JPEG
async function resizePhoto(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', 0.85);
}
