
import {
  Component,
  EventEmitter,
  Input,
  Output
} from '@angular/core';

// ==========================================
// TIPOS DE FAVORITOS
// ==========================================

export type FavoriteType =
  | 'characters'
  | 'locations'
  | 'episodes';

export interface FavoriteChange {
  id: number;
  type: FavoriteType;
  favorite: boolean;
}

// ==========================================
// COMPONENTE SHARED CARD
// ==========================================

@Component({
  selector: 'app-card',
  standalone: true,
  templateUrl: './card.component.html',
  styleUrls: ['./card.component.scss']
})
export class CardComponent {

  // ID del recurso
  @Input({ required: true })
  itemId!: number;

  // Categoría del recurso
  @Input({ required: true })
  type!: FavoriteType;

  // Estado del favorito
  @Input()
  favorite = false;

  // Evento de cambio
  @Output()
  favoriteChange = new EventEmitter<FavoriteChange>();

  // ==========================================
  // CAMBIAR ESTADO DE FAVORITO
  // ==========================================

  toggleFavorite(): void {

    const newFavoriteState = !this.favorite;

    this.favoriteChange.emit({
      id: this.itemId,
      type: this.type,
      favorite: newFavoriteState
    });

  }

}
