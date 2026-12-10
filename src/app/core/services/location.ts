import { Injectable, inject } from '@angular/core';

import {
  HttpClient,
  HttpParams,
  HttpResponse
} from '@angular/common/http';

import { Observable, map, tap } from 'rxjs';

import {
  Location
} from '../models/location.model';

import {
  ApiResponse
} from '../models/api-response.model';


// ==========================================
// INTERFAZ DE FILTROS
// ==========================================

export interface LocationFilters {

  name?: string;

  type?: string;

  dimension?: string;

}


@Injectable({
  providedIn: 'root'
})
export class LocationService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl =
    'https://rickandmortyapi.com/api/location';


  // ==========================================
  // OBTENER UBICACIONES CON QUERY PARAMS
  // ==========================================

  getAllLocations(
    page: number = 1,
    filters: LocationFilters = {}
  ): Observable<ApiResponse<Location>> {

    // PASO 1:
    // Crear los parámetros de consulta.

    let params = new HttpParams()
      .set('page', page.toString());


    // PASO 2:
    // Agregar filtros si existen.

    if (filters.name?.trim()) {

      params = params.set(
        'name',
        filters.name.trim()
      );

    }

    if (filters.type?.trim()) {

      params = params.set(
        'type',
        filters.type.trim()
      );

    }

    if (filters.dimension?.trim()) {

      params = params.set(
        'dimension',
        filters.dimension.trim()
      );

    }


    // PASO 3:
    // Mostrar información de la petición.

    console.log(
      '========================================'
    );

    console.info('[HTTP] Método: GET');

    console.info(
      '[HTTP] Endpoint:',
      this.apiUrl
    );

    console.info(
      '[HTTP] Query Params:',
      params.toString()
    );

    console.info(
      '[HTTP] URL completa:',
      `${this.apiUrl}?${params.toString()}`
    );

    console.table(

      params.keys().map(key => ({

        parametro: key,

        valor: params.get(key)

      }))

    );


    // PASO 4:
    // Realizar petición HTTP.

    return this.http
      .get<ApiResponse<Location>>(
        this.apiUrl,
        {
          params,
          observe: 'response'
        }
      )
      .pipe(

        tap({

          next: (
            response: HttpResponse<ApiResponse<Location>>
          ) => {

            console.info(
              '[HTTP] Status:',
              response.status
            );

            console.info(
              '[HTTP] URL de respuesta:',
              response.url
            );

            console.log(
              '[HTTP] Respuesta completa:',
              response.body
            );

            console.log(
              '[HTTP] Información de paginación:',
              response.body?.info
            );

            console.table(

              response.body?.results.map(location => ({

                id: location.id,

                nombre: location.name,

                tipo: location.type,

                dimension: location.dimension

              })) ?? []

            );

          },

          error: error => {

            console.error(
              '[HTTP] Error en la petición:',
              error
            );

            console.error(
              '[HTTP] Status:',
              error.status
            );

            console.error(
              '[HTTP] Respuesta del servidor:',
              error.error
            );

          }

        }),

        map(response => {

          if (!response.body) {

            throw new Error(
              'La API devolvió una respuesta vacía.'
            );

          }

          return response.body;

        })

      );

  }

}