// Two offline Web Audio loops. The browser only renders them after a play gesture.
function deskLoops(context) {
  const rate=22050, beat=60/84, tau=2*Math.PI;
  const music=context.createBuffer(1,16*4*beat*rate,rate);
  const rain=context.createBuffer(1,rate*13,rate);
  const mix=music.getChannelData(0),shower=rain.getChannelData(0);
  let seed=27;
  function noise(){seed=(seed*16807)%2147483647;return seed/1073741824-1;}
  const samples=new Map();
  function put(sound,pitch,at,volume) {
    const key=sound+pitch;
    if(!samples.has(key)){
      const duration={keys:3.6,bass:1.3,kick:.38,rim:.21,hat:.12}[sound];
      const wave=new Float32Array(Math.round(rate*duration));
      const freq=440*2**((pitch-69)/12);
      let prev=0;
      for(let i=0;i<wave.length;i++){
        const t=i/rate,p=tau*freq*t;
        let value=0;
        if(sound==='keys') {
          const bell=.85*Math.exp(-7*t)*Math.sin(p*2.003);
          value=(Math.sin(p+bell)+.21*Math.sin(p*1.004)+.16*Math.sin(p*2))*Math.exp(-1.7*t);
        } else if(sound==='bass') value=(Math.sin(p)+.22*Math.sin(2*p))*Math.exp(-2*t);
        else if(sound==='kick') value=Math.sin(tau*(51*t-1.8*Math.exp(-42*t)))*Math.exp(-14*t);
        else {
          const n=noise();
          value=sound==='hat'?(n-prev)*Math.exp(-51*t):(.55*n+.24*prev+.44*Math.sin(t*1165)*Math.exp(-12*t))*Math.exp(-18*t);
          prev=n;
        }
        wave[i]=value*Math.min(1,t/(sound==='keys'?.017:.003),(duration-t)*16);
      }
      samples.set(key,wave);
    }
    const wave=samples.get(key),start=Math.round(at*beat*rate);
    for(let i=0;i<wave.length;i++)mix[(start+i)%mix.length]+=wave[i]*volume;
  }
  // An original 84 BPM hip-hop loop. Offset the offbeats for swing.
  const chords=[
    [34,53,57,60,62],[33,52,55,60,64],[31,50,53,58,62],[36,52,58,62,65],
    [29,52,55,57,60],[33,55,58,61,64],[38,53,57,60,64],[36,52,58,62,67]
  ];
  const hook=[[72,74,77],[76,72],[],[70,69,67],[69,72],[73,76],[77,76,72],[70]];
  for(let bar=0;bar<16;bar++){
    const start=bar*4,[root,...notes]=chords[bar%8];
    const fill=bar%4===3;
    notes.forEach((n,i)=>{
      put('keys',n,start+.04+.012*i,.083);
      put('keys',n,start+(bar%2?1.58:2.59)+.011*i,.055);
    });
    put('bass',root,start+.035,.27);
    put('bass',root+12,start+1.59,.115);
    put('bass',root,start+2.34,.2);
    if(fill)put('bass',chords[(bar+1)%8][0]-1,start+3.57,.155);
    if(bar<7||bar>=10)hook[bar%8].forEach((n,i)=>{
      const at=start+[.58,1.32,2.02][i];
      put('keys',n,at,.074);put('keys',n,at+.75,.022);
    });
    for(const t of (bar%2?[0,.81,2.31,3.58]:[0,1.58,2.06]))put('kick',0,start+t,t===0?.53:.39);
    for(const t of [1.035,3.046]){put('rim',0,start+t,.225);put('rim',0,start+t+.017,.093);}
    if(fill)put('rim',0,start+2.8,.078);
    for(let i=0;i<8;i++){
      if(!fill||i<7)put('hat',0,start+.5*i+(i%2?.074:0),i%2?.033:.051);
    }
    if(fill)for(const t of [3.55,3.72,3.87])put('hat',0,start+t,.038);
  }
  // Soft saturation, a little tape noise and high-frequency rolloff.
  let tape=0;
  for(let i=0;i<mix.length;i++){
    tape+=.62*(mix[i]-tape);
    mix[i]=.84*Math.tanh(1.55*tape)+.003*noise();
  }
  // Smooth the loop boundary. A soft low layer and sparse droplets form the rain.
  let low=0,mid=0;
  for(let i=0;i<shower.length;i++){
    const n=noise();
    low+=.048*(n-low);mid+=.47*(n-mid);
    shower[i]=(.49*low+.13*mid+.024*n)*(1+.11*Math.sin(tau*i*3/shower.length));
  }
  for(let i=0;i<610;i++){
    const start=Math.floor((noise()+1)*.5*shower.length),hz=700+480*noise(),level=.014+.01*noise();
    for(let j=0;j<1150;j++){
      const t=j/rate;
      shower[(start+j)%shower.length]+=level*Math.sin(tau*hz*t*(1+4*t))*Math.exp(-96*t)*Math.min(1,t*500);
    }
  }
  for(let i=0;i<140;i++){
    shower[i]*=i/140;shower[shower.length-i-1]*=i/140;
  }
  return {music,rain};
}

