import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GalleryPhoto } from '../models';

// The gallery tabs, in the order they show
export const GALLERY_TABS = [
  { key: 'food', label: 'Food' },
  { key: 'bakery', label: 'The Bakery' },
  { key: 'custom_cakes', label: 'Custom Cakes' },
];

@Injectable({ providedIn: 'root' })
export class GalleryService {
  private http = inject(HttpClient);

  getPhotos(): Observable<GalleryPhoto[]> {
    return this.http.get<GalleryPhoto[]>('/api/gallery');
  }
}
