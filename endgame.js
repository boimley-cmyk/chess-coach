'use strict';
const resignButton=document.createElement('button');resignButton.id='resign';resignButton.textContent='Resign';document.getElementById('restart').after(resignButton);
const endPanel=document.createElement('div');endPanel.id='gameEnd';endPanel.className='lesson-panel';endPanel.hidden=true;
const endResult=document.createElement('p');endResult.setAttribute('role','status');
const endReview=document.createElement('button');endReview.id='endReview';endReview.textContent='Review game';endReview.className='primary';
const endNote=document.createElement('p');endPanel.append(endResult,endReview,endNote);document.getElementById('status').after(endPanel);
const resignDialog=document.createElement('dialog');resignDialog.className='decision';resignDialog.id='resignDialog';
const resignText=document.createElement('p'),resignConfirm=document.createElement('button'),resignCancel=document.createElement('button');resignConfirm.id='resignConfirm';resignConfirm.textContent='Confirm resignation';resignCancel.textContent='Keep playing';resignDialog.append(resignText,resignConfirm,resignCancel);document.body.append(resignDialog);
let resignSide=null;
function canResign(){return !busy&&!result()&&!coach&&reviewIndex===null&&!drag&&(!net||net.ready&&!netWorking&&!net.error);}
resignButton.onclick=()=>{if(!canResign())return;resignSide=net?net.color:aiMode?aiHuman:state.turn;resignText.textContent=(resignSide==='w'?'White':'Black')+', resign this game? Your opponent wins. You can review the moves afterward.';resignDialog.showModal();};
resignCancel.onclick=()=>resignDialog.close();
resignConfirm.onclick=async()=>{resignDialog.close();if(!canResign())return;if(net){await sendAction('resign');return;}if(aiMode)cancelAI();state={...state,resigned:resignSide};selected=null;queues={w:[],b:[]};queueMode='';document.getElementById('queueMode').value='';notice='';render();};
endReview.onclick=()=>{if(busy||!moves.length||coach)return;renderReviewResults();showView('review');if(!reviewRunning)document.getElementById('reviewStart').click();};
const endgameRender=render;render=function(){endgameRender();const ended=result();resignButton.disabled=!canResign();endPanel.hidden=!ended||!!coach;endResult.textContent=ended||'';endReview.disabled=busy||!moves.length||reviewRunning;endReview.textContent=reviewRunning?'Review in progress…':'Review game';endNote.textContent=moves.length?'Review the recorded moves, compare better options, and explore the engine’s lines.':'No moves were played to review.';if(state.resigned){document.getElementById('undo').disabled=true;document.getElementById('queueMode').disabled=true;}};
render();
