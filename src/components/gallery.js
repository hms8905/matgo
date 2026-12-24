function showCardGallery({cards,card,cardSkin}){
 const $=id=>document.getElementById(id)
  const months=['송학','매화','벚꽃','등나무','붓꽃','모란','싸리','억새','국화','단풍','오동','버드나무']
  const history=$('history')
  history.classList.add('gallery')
  const galleryCard=c=>'<figure class="gallery-card">'+card(c)+'<figcaption>'+(!c.m?'조커':c.k==='새'?'새 (열끗)':c.k)+'</figcaption></figure>'
  history.innerHTML='<h3>화투 도감 · '+(cardSkin==='classic'?'전통 화투':'애니메이션풍')+'</h3><div class="gallery-grid">'+months.map((name,i)=>
   '<section class="gallery-month"><h4>'+ (i+1)+'월 · '+name+'</h4><div class="row">'+cards.filter(c=>c.m===i+1).map(galleryCard).join('')+'</div></section>'
  ).join('')+'<section class="gallery-month"><h4>조커</h4><div class="row">'+cards.filter(c=>!c.m).map(galleryCard).join('')+'</div></section></div>'
  $('box').showModal()

}
