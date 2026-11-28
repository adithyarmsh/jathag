// Time zone of typed coordinates (step 0.5.2.1, D-146 item 3).
//
// When "Enter coordinates yourself" sends only latitude and longitude (no UTC offset), the chart and
// range endpoints work out the IANA time zone here, then treat it exactly like a searched place's zone
// (chart.ts, resolvePlaceClock): the offset valid on the birth date comes from the same time-zone rules,
// and in India the same "Which clock?" defaults apply (D-082/D-086).
//
// Library: geo-tz (MIT code; boundary data from timezone-boundary-builder, which is derived from
// OpenStreetMap, ODbL). Offline: the boundaries are files inside the package, nothing is sent anywhere.
// We use its "all" data set (every zone that differed at any time, not only since 1970), because births
// go back to 1800 and the offset is taken on the birth date. The data file is read in small slices on
// first use; loading the module itself only parses a ~0.9 MB index.
// Open sea and places outside every boundary get the nautical zone of the longitude (Etc/GMT±n).
// Where two zones overlap (a disputed area or a point exactly on a border) the first one returned is used,
// so the same coordinates always give the same zone.
// Nothing here logs or stores the coordinates.

import { find } from 'geo-tz/all';

/** The IANA time zone at these coordinates (decimal degrees, east and north positive). */
export function timeZoneAt(lat: number, lng: number): string {
  const zones = find(lat, lng);
  const zone = zones[0];
  if (!zone) throw new Error('No time zone found.');
  return zone;
}
