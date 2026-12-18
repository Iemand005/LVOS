// Engine and physics for Ver/*let*/var Störmer integration
// Lasse Lauwerys © 2023
// 30/12/2023

'use strict';

// The modern way to do this is with Object.assign()!
Element.prototype = {
    position: new Vector(),
    velocity: new Vector(),
    acceleration: new Vector(),
    update: function(){
        this.position.add(this.velocity.add(this.acceleration));
    }
};

// This is an older alternative to making classes with properties and inheritance. I am using constructor functions instead for compatibility with ES5 browsers.


function Ball(radius){
    this.position = new Vector(),
    this.velocity = new Vector(),
    this.acceleration = new Vector(),
    this.radius = radius || 1;
}

Ball.prototype[[Prototype]] = Element.prototype;  // Inherits the prototype of Element

function BallCollection(amount){
    this.balls = new Array(amount || 0).fill(new Ball);
}

BallCollection.prototype = {
    balls: [],
    updateAll: function () {
        balls.forEach(function (ball) {
            ball.update();
        });
    }
};