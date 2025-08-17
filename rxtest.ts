import {from, combineLatest, count, tap, } from 'rxjs'

function startProgram (){
 const obs1 = from(getGen1())
 const obs2 = from(getGen2())
 const comb = combineLatest([obs1, obs2])
 const comb1 = from(comb)
 comb1.pipe(count()).subscribe((co) => console.log(co, 'Count'))
 comb.subscribe({next:([res1, res2]) => {
    console.log(res1, res2)
 }, complete: () =>{
    console.log('Done')
 }})
}

async function* getGen1 (){
    for (let i=0; i<100; i++){
       
        const res = await new Promise(resolve => setTimeout(() => resolve(i+1), 1000))
        
        yield res
       
    }
}
async function* getGen2 (){
    for (let i=0; i<50; i++){
        const res = await new Promise(resolve => setTimeout(() => resolve(i+1), 2000))
        yield res
    }
}

startProgram()