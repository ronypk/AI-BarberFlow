import { AfterViewInit, Component, ElementRef, EventEmitter, OnDestroy, Output, ViewChild } from '@angular/core';

declare const L: any; // Leaflet, loaded from index.html

@Component({
  selector: 'app-map-picker',
  template: `
    <button type="button" class="btn ghost" style="margin-top:10px" (click)="useMyLocation()">📍 Use my current location</button>
    <div class="muted" style="margin-top:6px">…or click on the map to drop a pin.</div>
    <div #box class="map"></div>
    <div class="muted" *ngIf="lat !== null">Selected: {{ lat | number:'1.4-4' }}, {{ lng | number:'1.4-4' }}</div>`,
})
export class MapPickerComponent implements AfterViewInit, OnDestroy {
  @ViewChild('box') box!: ElementRef<HTMLElement>;
  @Output() picked = new EventEmitter<{ lat: number; lng: number }>();
  lat: number | null = null; lng: number | null = null;
  private map: any; private marker: any;

  ngAfterViewInit(): void {
    if (typeof L === 'undefined') return;
    this.map = L.map(this.box.nativeElement).setView([23.685, 90.356], 7); // Bangladesh
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(this.map);
    this.map.on('click', (e: any) => this.set(e.latlng.lat, e.latlng.lng));
  }
  ngOnDestroy(): void { this.map?.remove(); }

  useMyLocation(): void {
    navigator.geolocation?.getCurrentPosition(
      (p) => { this.set(p.coords.latitude, p.coords.longitude); this.map?.setView([p.coords.latitude, p.coords.longitude], 15); },
      () => alert('Location permission denied – please click on the map instead.'));
  }
  private set(lat: number, lng: number): void {
    this.lat = lat; this.lng = lng;
    if (this.map) { this.marker ? this.marker.setLatLng([lat, lng]) : (this.marker = L.marker([lat, lng]).addTo(this.map)); }
    this.picked.emit({ lat, lng });
  }
}
