import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Check, ImageOff, Link2 } from 'lucide-react';
import { assetsAPI } from '../services/api';

const AssetSearchInput = ({ value, onChange, fromAreaId, placeholder = 'Buscar activo por nombre, código, marca...', required = false }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(value || null);
  const [loading, setLoading] = useState(false);
  const timerRef = useRef(null);
  const wrapperRef = useRef(null);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Update internal state if value prop changes from outside
  useEffect(() => {
    if (!value && selected) {
      handleClear();
    }
  }, [value]);

  const doSearch = (q) => {
    if (q.trim().length < 2) { setResults([]); setOpen(false); return; }
    setLoading(true);
    assetsAPI.search(q, fromAreaId).then(r => {
      setResults(r.data);
      setOpen(true);
    }).catch(() => {}).finally(() => setLoading(false));
  };

  const handleInput = (e) => {
    const q = e.target.value;
    setQuery(q);
    if (selected) { setSelected(null); onChange(null); }
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => doSearch(q), 300);
  };

  const handleSelect = (asset) => {
    setSelected(asset);
    setQuery(`[${asset.code}] ${asset.name}${asset.brand ? ` · ${asset.brand}` : ''}`);
    setOpen(false);
    onChange(asset);
  };

  const handleClear = () => {
    setSelected(null); setQuery(''); setResults([]); setOpen(false); onChange(null);
  };

  return (
    <div ref={wrapperRef} style={{ position:'relative' }}>
      <div style={{ position:'relative' }}>
        <Search size={15} style={{ position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--gray-400)', pointerEvents:'none' }}/>
        <input className="form-control" style={{ paddingLeft:34, paddingRight: selected ? 34 : 12 }}
          value={query} onChange={handleInput} onFocus={() => query.length >= 2 && setOpen(true)}
          placeholder={placeholder} autoComplete="off" required={required && !selected}/>
        {selected && (
          <button type="button" onClick={handleClear} style={{ position:'absolute', right:8, top:'50%', transform:'translateY(-50%)', background:'none', border:'none', cursor:'pointer', color:'var(--gray-400)', padding:2 }}>
            <X size={14}/>
          </button>
        )}
      </div>

      {open && results.length > 0 && (
        <div style={{ position:'absolute', top:'calc(100% + 4px)', left:0, right:0, background:'white', border:'1.5px solid var(--gray-200)', borderRadius:10, zIndex:200, maxHeight:300, overflowY:'auto', boxShadow:'var(--shadow-lg)' }}>
          {loading && <div style={{ padding:'10px 14px', color:'var(--gray-400)', fontSize:13 }}>Buscando...</div>}
          {results.map(asset => {
            const hasStock = asset.available_qty > 0;
            return (
              <div key={asset.id} onClick={() => hasStock && handleSelect(asset)}
                style={{ padding:'10px 14px', borderBottom:'1px solid var(--gray-100)', cursor: hasStock ? 'pointer' : 'not-allowed', opacity: hasStock ? 1 : 0.5, transition:'background .1s' }}
                onMouseOver={e => hasStock && (e.currentTarget.style.background='var(--gray-50)')}
                onMouseOut={e => e.currentTarget.style.background='white'}>
                <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                  {asset.image_url
                    ? <img src={`http://${window.location.hostname}:5000${asset.image_url}`} alt="" style={{ width:32, height:32, objectFit:'cover', borderRadius:5, flexShrink:0 }}/>
                    : <div style={{ width:32, height:32, background:'var(--gray-100)', borderRadius:5, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}><ImageOff size={14} color="var(--gray-400)"/></div>
                  }
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:600, fontSize:13, color:'var(--gray-800)' }}>{asset.name}</div>
                    <div style={{ fontSize:11.5, color:'var(--gray-500)', display:'flex', gap:8, flexWrap:'wrap' }}>
                      <code style={{ background:'var(--gray-100)', padding:'0 5px', borderRadius:4 }}>{asset.code}</code>
                      {asset.brand && <span>{asset.brand}</span>}
                      {asset.model && <span>· {asset.model}</span>}
                    </div>
                  </div>
                  <div style={{ textAlign:'right', flexShrink:0 }}>
                    <div style={{ fontSize:12, fontWeight:700, color: hasStock ? 'var(--success)' : 'var(--danger)' }}>
                      {hasStock ? `${asset.available_qty} disp.` : 'Sin stock'}
                    </div>
                    {asset.peripheral_count > 0 && (
                      <div style={{ fontSize:11, color:'var(--primary-light)', display:'flex', alignItems:'center', gap:3, justifyContent:'flex-end' }}>
                        <Link2 size={11}/> {asset.peripheral_count} periférico(s)
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {results.length === 0 && !loading && (
            <div style={{ padding:'12px 14px', color:'var(--gray-400)', fontSize:13 }}>Sin resultados para "{query}"</div>
          )}
        </div>
      )}

      {selected && (
        <div style={{ marginTop:6, padding:'7px 10px', background:'#eff6ff', borderRadius:7, border:'1px solid #bfdbfe', fontSize:12.5, display:'flex', alignItems:'center', gap:8 }}>
          <Check size={13} color="var(--primary-light)"/>
          <span style={{ color:'var(--primary-light)', fontWeight:600 }}>{selected.name}</span>
          <span style={{ color:'var(--gray-500)' }}>— {selected.category_name}</span>
          {selected.serial_number && <span style={{ color:'var(--gray-400)' }}>S/N: {selected.serial_number}</span>}
        </div>
      )}
    </div>
  );
};

export default AssetSearchInput;
