// Shared prototype additions used by the modern bundle (Chrome / ES2021+ targets).
// The legacy ES5 / IE11 polyfills live in LegacyPolyfills.js and are only ever
// loaded through a `nomodule` script tag, so they never cost a modern browser anything.
//     Lasse Lauwerys © 2023

'use strict';

/**
 * Array-like iteration shared by every object. The length is read once so a callback
 * that mutates the collection cannot extend the loop, and a missing `length` is
 * treated as an empty collection instead of `undefined`.
 * @template T
 * @this {{length?: number, [key: number]: T}}
 * @param {(this: any, value: T, key: number, array: any) => void} callbackfn
 * @param {any} [thisArg]
 * @returns {void}
 */
function forEachIndexed(callbackfn, thisArg) {
	if (typeof callbackfn !== "function") throw new TypeError(callbackfn + " is not a function");
	var length = this == null || typeof this.length !== "number" ? 0 : this.length >>> 0;
	for (var i = 0; i < length; ++i) callbackfn.call(thisArg, this[i], i, this);
}

// Non-enumerable and configurable: it must not show up in for-in loops, but another
// implementation is still allowed to replace it.
if (!Object.prototype.hasOwnProperty("forEach")) Object.defineProperty(Object.prototype, "forEach", {
	value: forEachIndexed,
	writable: true,
	configurable: true
});

/**
 * @constructor
 * @param {number} [x]
 * @param {number} [y]
 */
function Vector(x, y) {
	if (typeof x != "number") x = 0, y = 0;
	else if (typeof y != "number") y = x;
	this.x = x;
	this.y = y;
}

/** @param {Vector} vector */
Vector.prototype.add = function (vector) { return this.x += vector.x, this.y += vector.y, this; };
/** @param {Vector} vector */
Vector.prototype.sub = function (vector) { return this.x -= vector.x, this.y -= vector.y, this; };
/** @param {Vector} vector */
Vector.prototype.mul = function (vector) { return this.x *= vector.x, this.y *= vector.y, this; };
/** @param {Vector} vector */
Vector.prototype.div = function (vector) { return this.x /= vector.x, this.y /= vector.y, this; };
/** @param {Vector} vector */
Vector.prototype.sum = function (vector) { return new Vector(this.x + vector.x, this.y + vector.y); };
/** @param {Vector} vector */
Vector.prototype.difference = function (vector) { return new Vector(this.x - vector.x, this.y - vector.y); };
/** @param {Vector} vector */
Vector.prototype.product = function (vector) { return new Vector(this.x * vector.x, this.y * vector.y); };
/** @param {Vector} vector */
Vector.prototype.quotient = function (vector) { return new Vector(this.x / vector.x, this.y / vector.y); };
/** @param {Vector} vector */
Vector.prototype.set = function (vector) { return this.x = vector.x, this.y = vector.y, this; };
Vector.prototype.clone = function () { return new Vector(this.x, this.y); };




/**
 * @class
 * @param {HTMLElement} target
 */
function Transformable(target) {
	this.target = target;
	/** @type {Transform} */
	this._transform = {};
	this._perspective = 100;
}

Object.defineProperty(Transformable.prototype, "perspective", {
	get: function() { return this._perspective; },
	set: function(value) {
		var parent = this.target.parentElement;
		if (parent) parent.style.perspective = Helpers.toPixels(this._perspective = value);
	}
});

Transformable.prototype.applyTransform = function() {
	Helpers.transformElement(this.target, this._transform);
};

/** @param {boolean} [animate] */
Transformable.prototype.update = function(animate) { if (animate) Helpers.animateElement(this.target, this.applyTransform, "transform", undefined, this, 1000); else this.applyTransform(); };
/**
 * @param {number} x @param {number} y @param {boolean} [animate]
 * @param y
 * @param animate
 */
Transformable.prototype.move = function(x, y, animate) { this._transform.x = x; this._transform.y = y; this.update(animate); };
/**
 * @param {number} [x] @param {number} [y] @param {boolean} [update] @param {boolean} [animate]
 * @param y
 * @param update
 * @param animate
 */
Transformable.prototype.scale = function(x, y, update, animate) { this._transform.scaleX = x || 1; this._transform.scaleY = y || 1; if (update) this.update(animate); };
/**
 * @param {number} x @param {number} [y] @param {number} [z] @param {boolean} [animate]
 * @param y
 * @param z
 * @param animate
 */
Transformable.prototype.rotate = function(x, y, z, animate) {
	if (y === undefined && z === undefined) this._transform.rotate = x;
	else this._transform.rotateX = x, this._transform.rotateY = y, this._transform.rotateZ = z;
	this.update(animate);
};