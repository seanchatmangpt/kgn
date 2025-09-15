import { parse } from 'csv-parse/sync';

export function moviesCsvToRDF(csvContent, baseURI = 'http://movies.example.org/') {
  const records = parse(csvContent, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  });

  let ttl = `@prefix : <${baseURI}> .
@prefix xsd: <http://www.w3.org/2001/XMLSchema#> .
@prefix owl: <http://www.w3.org/2002/07/owl#> .
@prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> .

# Classes
:Movie a owl:Class .
:Director a owl:Class .
:Genre a owl:Class .

# Properties
:hasDirector a owl:ObjectProperty .
:hasGenre a owl:ObjectProperty .
:title a owl:DatatypeProperty .
:releaseDate a owl:DatatypeProperty .
:runtime a owl:DatatypeProperty .
:budget a owl:DatatypeProperty .
:boxOffice a owl:DatatypeProperty .
:rating a owl:DatatypeProperty .
:name a owl:DatatypeProperty .

`;

  const directors = new Set();
  const genres = new Set();

  // Process movies
  records.forEach((record, index) => {
    if (!record.title || !record.director) return;
    const movieId = record.title.replace(/\s+/g, '');
    const directorId = record.director.replace(/\s+/g, '');
    const genreId = record.genre || 'Unknown';

    directors.add(record.director);
    genres.add(record.genre);

    ttl += `
# Movie: ${record.title}
:${movieId} a :Movie ;
    :title "${record.title}" ;
    :releaseDate "${record.releaseDate}"^^xsd:date ;
    :runtime ${record.runtime} ;
    :budget ${record.budget} ;
    :boxOffice ${record.boxOffice} ;
    :rating ${record.rating} ;
    :hasDirector :${directorId} ;
    :hasGenre :${genreId} .
`;
  });

  // Add directors
  ttl += '\n# Directors\n';
  directors.forEach(director => {
    const directorId = director.replace(/\s+/g, '');
    ttl += `:${directorId} a :Director ;\n    :name "${director}" .\n`;
  });

  // Add genres
  ttl += '\n# Genres\n';
  genres.forEach(genre => {
    ttl += `:${genre} a :Genre .\n`;
  });

  return ttl;
}