import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { MenuItem } from '../models';

@Injectable({ providedIn: 'root' })
export class MenuService {
  private http = inject(HttpClient);

  // Asks Express for the menu (the proxy sends /api to port 3000)
  getMenu(): Observable<MenuItem[]> {
    return this.http.get<MenuItem[]>('/api/menu');
  }
  // Asks Express for one item
  getItem(id: number): Observable<MenuItem> {
    return this.http.get<MenuItem>(`/api/menu/${id}`);
  }
}
