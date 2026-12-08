import { Component, inject, signal, computed } from '@angular/core';
import { GalleryService, GALLERY_TABS } from '../../services/gallery.service';
import { GalleryPhoto } from '../../models';

@Component({
  selector: 'app-gallery',
  templateUrl: './gallery.html',
})
export class Gallery {
  private galleryService = inject(GalleryService);

  tabs = GALLERY_TABS;
  tab = signal('food');
  photos = signal<GalleryPhoto[]>([]);

  // Only the photos in the open tab
  shownPhotos = computed(() => this.photos().filter((photo) => photo.tab === this.tab()));

  constructor() {
    this.galleryService.getPhotos().subscribe((photos) => this.photos.set(photos));
  }
}
