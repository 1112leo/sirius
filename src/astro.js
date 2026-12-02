import * as A from 'astronomy-engine';
import {magvar} from 'magvar';
export const normalize = a => ((a%360)+360)%360;
export const difference = (target,heading) => normalize(target-heading+180)-180;
export function observer(loc){return new A.Observer(loc.lat,loc.lon,loc.height);}
export function defineSirius(date){
  const years=(date.getTime()-Date.UTC(2000,0,1,12))/(365.25*86400000);
  const dec0=-(16+42/60+58.0171/3600);
  const ra0=6+45/60+8.91728/3600;
  // Catalog pmRA includes cos(dec); RA is in hours.
  const ra=ra0+(-546.01*years/3600000)/Math.cos(dec0*Math.PI/180)/15;
  const dec=dec0-1223.07*years/3600000;
  A.DefineStar(A.Body.Star1,ra,dec,3.261563777/0.37921);
}
export function horizontal(date,obs,refraction=false){
  defineSirius(date);
  const e=A.Equator(A.Body.Star1,date,obs,true,true);
  const g=A.Horizon(date,obs,e.ra,e.dec);
  const apparent=refraction&&g.altitude>=5?A.Horizon(date,obs,e.ra,e.dec,'normal'):g;
  return {az:apparent.azimuth,alt:apparent.altitude,geometric:g.altitude};
}
export function sunAltitude(date,obs){const e=A.Equator(A.Body.Sun,date,obs,true,true);return A.Horizon(date,obs,e.ra,e.dec).altitude;}
export function events(date,obs){
  defineSirius(date);
  const rise=A.SearchAltitude(A.Body.Star1,obs,1,date,2,0);
  const set=A.SearchAltitude(A.Body.Star1,obs,-1,date,2,0);
  const culm=A.SearchHourAngle(A.Body.Star1,obs,0,date,1);
  return {rise:rise?.date,set:set?.date,culm:culm?.time.date,max:culm?horizontal(culm.time.date,obs,false).alt:null};
}
export function declination(loc,date){const y=date.getUTCFullYear();if(y<2025||y>=2030)return null;return magvar(loc.lat,loc.lon,loc.height/1000,date);}
